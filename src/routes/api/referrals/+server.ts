import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { readUser } from '$lib/server/session';
import { codeFor, downlineFor, ledgerFor, referralStorageReady, registerCode, settlePendingCommissions } from '$lib/server/referrals';

/** This account's referral identity, downline and 25% commission ledger. */
export const GET: RequestHandler = async (event) => {
	const user = await readUser(event);
	if (!user) return json({ error: 'sign in required' }, { status: 401 });
	const code = await codeFor(user.email, user.hubSubject ?? '', user.workspaceKey);
	const payload = {
		configured: referralStorageReady(event),
		code,
		ewinUserId: user.hubSubject || user.workspaceKey.replace(/^scriptora-/, '').toUpperCase().slice(0, 10),
		downline: [] as Awaited<ReturnType<typeof downlineFor>>,
		commissions: [] as Awaited<ReturnType<typeof ledgerFor>>['entries'],
		earnedKobo: 0
	};
	if (!payload.configured) return json(payload);
	await registerCode(event, {
		code,
		name: user.name,
		email: user.email,
		workspaceKey: user.workspaceKey,
		ewinUserId: payload.ewinUserId,
		createdAt: new Date().toISOString()
	});
	const downline = await downlineFor(event, code);
	const ledger = await settlePendingCommissions(event, code);
	return json({ ...payload, downline, commissions: ledger.entries, earnedKobo: ledger.earnedKobo });
};
