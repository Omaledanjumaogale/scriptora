import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { readUser } from '$lib/server/session';
import { walletConfigured, walletRequest } from '$lib/server/wallet';

/**
 * E-WIN central wallet balance for the signed-in user, in kobo (NGN). The
 * bridge is idempotent, so the balance read reuses a per-user daily key.
 */
export const GET: RequestHandler = async (event) => {
	const user = await readUser(event);
	if (!user) return json({ error: 'sign in required' }, { status: 401 });
	if (!walletConfigured(event)) {
		return json({ configured: false, balanceKobo: null, currency: 'NGN' });
	}
	// Key format the hub validates: [A-Za-z0-9_.:-]{8,150}
	const key = `bal:${user.workspaceKey}:${new Date().toISOString().slice(0, 10)}`;
	const result = await walletRequest(event, 'balance', user.email, key);
	if (!result.ok) {
		return json({ configured: true, ok: false, error: result.error ?? 'wallet unavailable' }, { status: 200 });
	}
	const detail = (result.detail ?? {}) as { availableKobo?: number; currency?: string };
	return json({
		configured: true,
		ok: true,
		balanceKobo: typeof detail.availableKobo === 'number' ? detail.availableKobo : null,
		currency: detail.currency ?? 'NGN'
	});
};
