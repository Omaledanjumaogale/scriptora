import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { checkPasswordAccount, findAccount, touchAccount, verifyPasswordAccount } from '$lib/server/accounts';
import { issueAdminSession, issueUserSession, passwordMatches } from '$lib/server/session';

type Body = { email?: string; password?: string };

/**
 * Unified email + password sign-in.
 *
 * - Super admin (SUPER_ADMIN_EMAIL): verified against the deployment secret
 *   (auto-provisioning the account record on first use) and receives BOTH the
 *   user session and the 12-hour admin session — one login, unlimited access.
 * - Everyone else: verified against their R2-backed password account and
 *   receives a standard subscribed-user session.
 */
export const POST: RequestHandler = async (event) => {
	let body: Body;
	try {
		body = (await event.request.json()) as Body;
	} catch {
		return json({ error: 'Invalid request' }, { status: 400 });
	}
	const email = String(body.email ?? '').trim();
	const password = String(body.password ?? '');
	if (!email || !password) return json({ error: 'Email and password are required.' }, { status: 400 });

	const { runtimeEnv } = await import('$lib/server/env');
	const adminEmail = runtimeEnv(event).SUPER_ADMIN_EMAIL ?? '';
	const isSuperAdmin = Boolean(adminEmail) && email.trim().toLowerCase() === adminEmail.trim().toLowerCase();

	if (isSuperAdmin) {
		let account = await findAccount(event, email);
		const envOk = await passwordMatches(event, email, password);
		const storedOk = account ? await verifyPasswordAccount(event, email, password) : false;
		if (!envOk && !storedOk) return json({ error: 'Invalid email or password.' }, { status: 401 });
		if (!account) {
			// First sign-in with the deployment secret: provision the record so
			// the users view lists the operator too.
			account = await findAccount(event, email);
			if (!account) {
				try {
					account = await touchAccount(event, { email, name: 'Omale Danjuma Ogale', provider: 'password', role: 'admin' });
				} catch {
					account = null;
				}
			}
		}
		const session = await issueUserSession(event, {
			sub: email,
			email,
			name: account?.name ?? 'Omale Danjuma Ogale',
			provider: 'password',
			role: 'admin'
		});
		await issueAdminSession(event, email);
		return json({ ok: true, user: session, role: 'admin' });
	}

	try {
		const check = await checkPasswordAccount(event, email, password);
		if (!check.ok) return json({ error: 'Invalid email or password.' }, { status: 401 });
		const account = await findAccount(event, email);
		if (!account) return json({ error: 'Invalid email or password.' }, { status: 401 });
		const session = await issueUserSession(event, {
			sub: account.email,
			email: account.email,
			name: account.name,
			provider: 'password',
			role: account.role
		});
		return json({ ok: true, user: session, role: account.role });
	} catch (error) {
		// Log server-side only: the client never receives storage internals.
		console.error('login: account storage unavailable', error);
		return json({ error: 'Account storage is unreachable — try again shortly.' }, { status: 503 });
	}
};
