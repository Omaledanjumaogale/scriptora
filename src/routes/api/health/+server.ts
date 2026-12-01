import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { integrationPresence, runtimeEnv } from '$lib/server/env';

/**
 * Public liveness probe. Booleans only — never names, keys or account data.
 * Used by the uptime cron workflow and by the PWA's offline banner.
 */
export const GET: RequestHandler = async (event) => {
	const env = runtimeEnv(event);
	const presence = integrationPresence(env);
	return json(
		{
			ok: true,
			service: 'scriptora',
			at: new Date().toISOString(),
			integrations: {
				convex: presence.convex,
				wallet: presence.wallet,
				r2: presence.r2,
				email: presence.resend,
				gurubot: presence.gurubot,
				push: Boolean(env.VAPID_PUBLIC_KEY || env.PUBLIC_VAPID_KEY)
			}
		},
		{ headers: { 'cache-control': 'no-store' } }
	);
};
