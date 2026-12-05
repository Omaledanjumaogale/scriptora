import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { exchangeCode } from '$lib/server/oauth';
import { clearOAuthState, issueUserSession, readOAuthState, superAdminEmail } from '$lib/server/session';
import { touchAccount } from '$lib/server/accounts';
import { sendWelcomeEmail } from '$lib/server/resend';

export const GET: RequestHandler = async (event) => {
	const code = event.url.searchParams.get('code');
	const state = event.url.searchParams.get('state');
	const expected = readOAuthState(event);
	clearOAuthState(event);
	if (!code || !state || !expected || state !== expected) {
		redirect(302, '/login?error=oauth-state');
	}
	try {
		const profile = await exchangeCode(event, 'google', code);
		await issueUserSession(event, {
			...profile,
			role: profile.email.trim().toLowerCase() === superAdminEmail(event) ? 'admin' : 'user'
		});
		// Keep the account directory complete across all providers (best-effort).
		void touchAccount(event, { email: profile.email, name: profile.name, provider: 'google' }).catch(() => undefined);
		void sendWelcomeEmail(event, profile.email, profile.name, 'Google').catch(() => undefined);
		redirect(302, '/app');
	} catch (error) {
		const message = error instanceof Error ? error.message : 'Google sign-in failed';
		redirect(302, `/login?error=${encodeURIComponent(message)}`);
	}
};
