import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { readUser } from '$lib/server/session';
import { deleteObject } from '$lib/server/r2';

export const POST: RequestHandler = async (event) => {
	const user = await readUser(event);
	if (!user) return json({ error: 'sign in required' }, { status: 401 });
	try {
		await deleteObject(event, `push/${user.workspaceKey}.json`);
	} catch {
		/* nothing stored */
	}
	return json({ ok: true });
};
