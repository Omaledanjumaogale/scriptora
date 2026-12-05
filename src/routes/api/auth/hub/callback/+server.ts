import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { runtimeEnv } from '$lib/server/env';
import { issueUserSession, superAdminEmail } from '$lib/server/session';
import { touchAccount } from '$lib/server/accounts';
import { putObject } from '$lib/server/r2';

/**
 * Hub-side single sign-on completion.
 *
 * Flow (E-WIN platform spec §5/§7):
 *  1. The user opens the studio's "Continue with E-WIN" button, which links to
 *     `https://ewinproject.org/api/sso/start?platform=scriptora&return=<this route>`.
 *  2. The Hub (identity provider) issues a short-lived, single-use,
 *     platform-bound ticket to an ACTIVE, approved member and redirects back
 *     here with `ewin_ticket`.
 *  3. This server redeems the ticket at POST <hub-convex-site>/sso/redeem —
 *     the browser never sees the hub session — and mints a local session.
 *  4. A platform_account_link record is archived to R2 so the ecosystem can
 *     reconcile identity mappings.
 *
 * Central-identity revocation: the ticket is only issued to active members,
 * and each redemption re-validates status server-side. When the hub exposes a
 * standing identity-check endpoint (EWIN_IDENTITY_CHECK_URL), session reads
 * will revalidate against it fail-closed.
 */
export const GET: RequestHandler = async (event) => {
	const env = runtimeEnv(event);
	const fail = (message: string) =>
		redirect(303, `/login?error=${encodeURIComponent(message)}`);
	const ticket = event.url.searchParams.get('ewin_ticket') ?? '';
	const platform = event.url.searchParams.get('ewin_platform') ?? 'scriptora';
	if (!ticket || platform !== 'scriptora') return fail('Sign-in ticket missing. Start again from the E-WIN hub.');

	const site = env.EWIN_SSO_SITE_URL ?? env.EWIN_WALLET_URL ?? '';
	if (!site) return fail('Central sign-in is not configured yet. Use Google or GitHub.');
	let url: URL;
	try {
		url = new URL('/sso/redeem', site.startsWith('https') ? site : `https://${site}`);
	} catch {
		return fail('Central sign-in is misconfigured.');
	}

	let identity: { subject?: string; email?: string; name?: string; handle?: string };
	try {
		const response = await fetch(url, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ version: 1, platformId: 'scriptora', ticket }),
			signal: AbortSignal.timeout(15_000)
		});
		const body = (await response.json()) as { ok?: boolean; identity?: typeof identity; error?: string };
		if (!response.ok || !body.ok || !body.identity) {
			return fail(body.error ? `E-WIN sign-in failed: ${body.error}` : 'E-WIN sign-in failed.');
		}
		identity = body.identity;
	} catch {
		return fail('The E-WIN hub is unreachable. Try Google or GitHub.');
	}
	if (!identity.email || !identity.name) return fail('The E-WIN hub returned an incomplete identity.');

	const user = await issueUserSession(event, {
		sub: `hub:${identity.subject ?? identity.handle ?? identity.email}`,
		email: identity.email,
		name: identity.name,
		provider: 'hub',
		hubSubject: identity.subject,
		role: identity.email.trim().toLowerCase() === superAdminEmail(event) ? 'admin' : 'user'
	});

	// Keep the account directory complete across all providers (best-effort).
	void touchAccount(event, { email: identity.email, name: identity.name, provider: 'hub' }).catch(() => undefined);

	// Platform account link — archived to R2 for ecosystem reconciliation.
	try {
		const link = {
			platformId: 'scriptora',
			hubSubject: identity.subject,
			handle: identity.handle,
			email: user.email,
			workspaceKey: user.workspaceKey,
			provider: 'hub',
			linkedAt: new Date().toISOString()
		};
		await putObject(event, `accounts/${user.workspaceKey}/hub-link.json`, new TextEncoder().encode(JSON.stringify(link)), 'application/json');
	} catch {
		/* archive is best-effort; the session is already valid */
	}

	redirect(303, '/app');
};
