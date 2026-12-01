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
	const result = await linkReferral(event, { workspaceKey: user.workspaceKey, email: user.email, name: user.name }, code);
	if (result.ok) return json({ ok: true, code });
	if (result.reason === 'self') {
		return json({ ok: false, code, error: 'you cannot use your own referral code' }, { status: 400 });
	}
	if (result.reason === 'storage') {
		return json({ ok: false, code, error: 'referral storage unavailable, try again' }, { status: 503 });
	}
	if (result.reason === 'invalid') {
		return json({ ok: false, code, error: 'invalid referral code' }, { status: 400 });
	}
	return json({ ok: false, code, error: 'referral code not recognised' }, { status: 404 });
};
