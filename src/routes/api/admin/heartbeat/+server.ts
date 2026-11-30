import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { readAdmin } from '$lib/server/session';
import { walletConfigured, walletRequest } from '$lib/server/wallet';

/**
 * Operator-triggered platform heartbeat to the E-WIN central wallet bridge.
 * Explicit and manual (not scheduled) so the ecosystem control plane stays a
 * thin, low-write surface per the data-egress policy.
 */
export const POST: RequestHandler = async (event) => {
	const admin = await readAdmin(event);
	if (!admin) return json({ error: 'admin session required' }, { status: 401 });
	if (!walletConfigured(event)) {
		return json(
			{
				ok: false,
				configured: false,
				hint: 'Set EWIN_WALLET_URL and EWIN_WALLET_SERVICE_KEY (hub env EWIN_WALLET_KEY_SCRIPTORA) to activate the central wallet.'
			},
			{ status: 200 }
		);
	}
	const key = `scriptora-heartbeat-${new Date().toISOString().slice(0, 13)}`; // hourly idempotency bucket
	const result = await walletRequest(event, 'heartbeat', admin.email, key);
	return json(result, { status: 200 });
};
