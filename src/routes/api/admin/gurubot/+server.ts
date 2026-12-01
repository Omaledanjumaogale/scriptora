import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { readAdmin } from '$lib/server/session';
import { gurubotConfig, gurubotRelay } from '$lib/server/gurubot';

export const GET: RequestHandler = async (event) => {
	const admin = await readAdmin(event);
	if (!admin) return json({ error: 'admin session required' }, { status: 401 });
	const { configured, baseUrl } = gurubotConfig(event);
	return json({ configured, baseUrl, admin: admin.email });
};

export const POST: RequestHandler = async (event) => {
	const admin = await readAdmin(event);
	if (!admin) return json({ error: 'admin session required' }, { status: 401 });
	const body = (await event.request.json().catch(() => ({}))) as Record<string, unknown>;
	const action = String(body.action ?? 'message');
	if (!['message', 'decide'].includes(action)) return json({ error: 'unsupported action' }, { status: 400 });
	const result = await gurubotRelay(event, { ...body, action });
	return json({ ...result, admin: admin.email }, { status: result.ok ? 200 : result.status });
};
