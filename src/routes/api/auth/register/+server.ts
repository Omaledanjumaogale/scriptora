import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { AccountError, createPasswordAccount } from '$lib/server/accounts';
import { issueUserSession } from '$lib/server/session';
import { sendWelcomeEmail } from '$lib/server/resend';
import { linkReferral } from '$lib/server/referrals';

/** Email + password registration — the non-OAuth path for new members. */
export const POST: RequestHandler = async (event) => {
	let body: { name?: string; email?: string; password?: string; ref?: string };
	try {
		body = (await event.request.json()) as typeof body;
	} catch {
		return json({ error: 'Invalid request' }, { status: 400 });
	}
	const referredBy = typeof body.ref === 'string' ? body.ref.toUpperCase().slice(0, 24) : undefined;
	try {
		const account = await createPasswordAccount(event, {
			name: String(body.name ?? ''),
			email: String(body.email ?? ''),
			password: String(body.password ?? ''),
			referredBy
		});
		const session = await issueUserSession(event, {
			sub: account.email,
			email: account.email,
			name: account.name,
			provider: 'password',
			role: 'user'
		});
		void sendWelcomeEmail(event, account.email, account.name, 'email & password').catch(() => undefined);
		if (referredBy) {
			void linkReferral(event, {
				workspaceKey: account.workspaceKey,
				email: account.email,
				name: account.name
			}, referredBy).catch(() => undefined);
		}
		return json({ ok: true, user: session, role: 'user' });
	} catch (error) {
		if (error instanceof AccountError) return json({ error: error.message }, { status: error.status });
		console.error('register: account storage unavailable', error);
		return json({ error: 'Account storage is unreachable — try again shortly.' }, { status: 503 });
	}
};
