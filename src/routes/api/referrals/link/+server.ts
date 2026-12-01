import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { readUser } from '$lib/server/session';
import { linkReferral, normaliseCode, referralStorageReady } from '$lib/server/referrals';

/** Attribute this account to a referrer. Runs once per account. */
export const POST: RequestHandler = async (event) => {
	const user = await readUser(event);
	if (!user) return json({ error: 'sign in required' }, { status: 401 });
	if (!referralStorageReady(event)) return json({ ok: false, error: 'referral storage unavailable' }, { status: 503 });
	const body = (await event.request.json().catch(() => ({}))) as { code?: string };
	const code = normaliseCode(body.code);
	if (!code) return json({ error: 'code required' }, { status: 400 });
	const linked = await linkReferral(event, { workspaceKey: user.workspaceKey, email: user.email, name: user.name }, code);
	return json({ ok: linked, code, error: linked ? undefined : 'referral code not recognised' }, { status: linked ? 200 : 404 });
};
