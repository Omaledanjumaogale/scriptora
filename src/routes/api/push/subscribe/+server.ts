import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { readUser } from '$lib/server/session';
import { putObject } from '$lib/server/r2';

/** Persist this device's push subscription alongside the user's account. */
export const POST: RequestHandler = async (event) => {
	const user = await readUser(event);
	if (!user) return json({ error: 'sign in required' }, { status: 401 });
	const body = (await event.request.json().catch(() => null)) as { endpoint?: string; keys?: { p256dh?: string; auth?: string } } | null;
	if (!body?.endpoint || !body.keys?.p256dh || !body.keys.auth) {
		return json({ error: 'invalid subscription' }, { status: 400 });
	}
	try {
		const record = {
			workspaceKey: user.workspaceKey,
			email: user.email,
			endpoint: body.endpoint,
			keys: body.keys,
			updatedAt: new Date().toISOString()
		};
		await putObject(event, `push/${user.workspaceKey}.json`, new TextEncoder().encode(JSON.stringify(record)), 'application/json');
		return json({ ok: true });
	} catch {
		return json({ ok: false, error: 'push storage unavailable' }, { status: 503 });
	}
};
