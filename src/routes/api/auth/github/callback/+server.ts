import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { exchangeCode } from '$lib/server/oauth';
import { clearOAuthState, issueUserSession, readOAuthState } from '$lib/server/session';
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
		const profile = await exchangeCode(event, 'github', code);
		await issueUserSession(event, profile);
		void sendWelcomeEmail(event, profile.email, profile.name, 'GitHub').catch(() => undefined);
		redirect(302, '/app');
	} catch (error) {
		const message = error instanceof Error ? error.message : 'GitHub sign-in failed';
		redirect(302, `/login?error=${encodeURIComponent(message)}`);
	}
};
