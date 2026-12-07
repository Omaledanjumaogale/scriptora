import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { readUser } from '$lib/server/session';
import { getLiveState, saveLiveState } from '$lib/server/convex';
import { deleteObject, getObject, putObject } from '$lib/server/r2';
import type { AppState } from '$lib/types';

const MAX_STATE_BYTES = 8 * 1024 * 1024;

function stateKey(workspaceKey: string): string {
	return `${workspaceKey}/state.json`;
}

function countWords(state: AppState): number {
	return (state.books ?? []).reduce((sum, book) => {
		const chapters = book.chapters ?? [];
		return sum + chapters.reduce((inner, chapter) => inner + Number(chapter.wordCount ?? 0), 0);
	}, 0);
}

function counts(state: AppState): { bookCount: number; wordCount: number } {
	const bookCount = (state.books ?? []).length;
	return { bookCount, wordCount: countWords(state) };
}

/**
 * Bulk payload handling: the serialized AppState lives in R2 when the bucket
 * is configured (free internet egress, no Convex file serving); Convex keeps
 * only a small pointer document with aggregate counts. When R2 is not
 * configured the legacy inline-Convex path is used so the studio still syncs.
 */
export const GET: RequestHandler = async (event) => {
	const user = await readUser(event);
	if (!user) return json({ mode: 'signed-out', state: null, authenticated: false });
	try {
		const doc = await getLiveState(event, user.workspaceKey);
		if (!doc.found) {
			return json({ mode: 'empty', state: null, workspaceKey: user.workspaceKey, authenticated: true });
		}
		let state: AppState | undefined = doc.state;
		let storage: 'r2' | 'inline' = 'inline';
		if (!state && doc.r2Key) {
			const object = await getObject(event, doc.r2Key);
			const text = await new Response(object.body).text();
			state = JSON.parse(text) as AppState;
			storage = 'r2';
		}
		if (!state) {
			return json({ mode: 'empty', state: null, workspaceKey: user.workspaceKey, authenticated: true });
		}
		return json({
			mode: 'live',
			state,
			workspaceKey: user.workspaceKey,
			updatedAt: doc.updatedAt,
			source: doc.source,
			storage
		});
	} catch (error) {
		// Convex unreachable or its quota lapsed. The authoritative payload is
		// mirrored in R2 on every save, so read it directly instead of going
		// offline — the studio keeps working and re-syncs when Convex returns.
		try {
			const object = await getObject(event, stateKey(user.workspaceKey));
			const state = JSON.parse(await new Response(object.body).text()) as AppState;
			return json({
				mode: 'live',
				state,
				workspaceKey: user.workspaceKey,
				source: 'r2-fallback',
				storage: 'r2',
				authenticated: true,
				warning: error instanceof Error ? error.message : 'live index unavailable'
			});
		} catch {
			return json(
				{
					mode: 'offline',
					state: null,
					error: error instanceof Error ? error.message : 'Live state unavailable',
					authenticated: true
				},
				{ status: 200 }
			);
		}
	}
};

export const POST: RequestHandler = async (event) => {
	const user = await readUser(event);
	if (!user) return json({ error: 'sign in required' }, { status: 401 });
	const length = Number(event.request.headers.get('content-length') ?? 0);
	if (length > 9_000_000) return json({ error: 'state too large' }, { status: 413 });
	let body: { state?: AppState; source?: 'live' | 'imported' | 'empty' };
	try {
		body = (await event.request.json()) as typeof body;
	} catch {
		return json({ error: 'invalid json' }, { status: 400 });
	}
	if (!body.state || typeof body.state !== 'object') return json({ error: 'state required' }, { status: 400 });
	const state: AppState = { ...body.state, updatedAt: new Date().toISOString() };
	const { bookCount, wordCount } = counts(state);
	try {
		const payload = JSON.stringify(state);
		const bytes = new TextEncoder().encode(payload);
		if (bytes.byteLength > MAX_STATE_BYTES) return json({ error: 'state too large' }, { status: 413 });
		const key = stateKey(user.workspaceKey);
		await putObject(event, key, bytes, 'application/json');
		const result = await saveLiveState(event, {
			workspaceKey: user.workspaceKey,
			userEmail: user.email,
			r2Key: key,
			sizeBytes: bytes.byteLength,
			bookCount,
			wordCount,
			source: body.source ?? 'live'
		});
		return json({ ...result, storage: 'r2' });
	} catch (r2Error) {
		// R2 unavailable — fall back to the legacy inline-Convex document so the
		// studio never loses a save.
		try {
			const result = await saveLiveState(event, {
				workspaceKey: user.workspaceKey,
				userEmail: user.email,
				state,
				source: body.source ?? 'live'
			});
			return json({ ...result, storage: 'inline', warning: r2Error instanceof Error ? r2Error.message : 'r2 unavailable' });
		} catch (error) {
			return json(
				{ error: error instanceof Error ? error.message : 'Live save failed', fallback: true },
				{ status: 200 }
			);
		}
	}
};
