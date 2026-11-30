import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { readAdmin } from '$lib/server/session';
import { adminState } from '$lib/server/convex';
import { getObject } from '$lib/server/r2';

export const GET: RequestHandler = async (event) => {
	const admin = await readAdmin(event);
	if (!admin) return json({ error: 'admin session required' }, { status: 401 });
	const key = event.url.searchParams.get('key');
	if (!key) return json({ error: 'key required' }, { status: 400 });
	try {
		const doc = await adminState(event, key);
		let state = doc.state;
		if (!state && doc.r2Key) {
			const object = await getObject(event, doc.r2Key);
			state = JSON.parse(await new Response(object.body).text());
		}
		return json({ ...doc, state, storage: doc.r2Key ? 'r2' : 'inline' });
	} catch (error) {
		return json({ error: error instanceof Error ? error.message : 'State unavailable' }, { status: 502 });
	}
};
