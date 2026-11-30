import type { RequestEvent } from '@sveltejs/kit';

/**
 * E-WIN central wallet adapter (server-only).
 *
 * Signs and sends operations to the ecosystem wallet bridge at
 * `POST {EWIN_WALLET_URL}/wallet/v1` using the same contract as the official
 * `ewin-wallet-sdk`: an HMAC-SHA256 signature of `${timestamp}.${body}` in the
 * `X-Ewin-Signature` header. Operations are idempotent — the bridge keys them
 * on (platformId, key) and rejects payload changes for the same key.
 *
 * Scope for Scriptora: the studio bills a flat enterprise subscription, not
 * per-action metering, so the adapter speaks `heartbeat` (platform liveness
 * registration) and `balance` (operator visibility) only. It activates when
 * `EWIN_WALLET_SERVICE_KEY` is set — the per-platform secret the hub issues
 * for `platformId: scriptora` (hub env `EWIN_WALLET_KEY_SCRIPTORA`). Without
 * it, every call returns `{ configured: false }` and nothing is sent.
 */

export type WalletOperation = 'heartbeat' | 'balance' | 'quote' | 'hold' | 'release' | 'refund';

/** Action key Scriptora registers with the hub payg catalogue. */
export const EBOOK_EXPORT_ACTION = 'ebook.export';

export type WalletResult = {
	ok: boolean;
	configured: boolean;
	operation: WalletOperation;
	detail?: unknown;
	error?: string;
};

export function walletConfigured(event: RequestEvent): boolean {
	const env = runtimeEnv(event);
	return Boolean(env.EWIN_WALLET_URL && env.EWIN_WALLET_SERVICE_KEY && env.EWIN_WALLET_SERVICE_KEY.length >= 32);
}

function runtimeEnv(event: RequestEvent): Record<string, string | undefined> {
	const locals = event.locals as { env?: Record<string, string | undefined> };
	const out: Record<string, string | undefined> = {};
	const source = (locals.env ?? {}) as Record<string, unknown>;
	for (const key of ['EWIN_WALLET_URL', 'EWIN_WALLET_SERVICE_KEY', 'EWIN_WALLET_PLATFORM_ID', 'PUBLIC_CONVEX_SITE_URL']) {
		if (typeof source[key] === 'string') out[key] = source[key] as string;
		else if (typeof process.env[key] === 'string') out[key] = process.env[key];
	}
	return out;
}

export async function walletRequest(
	event: RequestEvent,
	operation: WalletOperation,
	subject: string,
	key: string,
	input: { actionKey?: string; target?: string; quoteId?: string; resultId?: string } = {}
): Promise<WalletResult> {
	const env = runtimeEnv(event);
	const serviceKey = env.EWIN_WALLET_SERVICE_KEY;
	const base = env.EWIN_WALLET_URL ?? (env.PUBLIC_CONVEX_SITE_URL ? `${env.PUBLIC_CONVEX_SITE_URL}` : '');
	const platformId = env.EWIN_WALLET_PLATFORM_ID ?? 'scriptora';
	if (!serviceKey || serviceKey.length < 32 || !base) {
		return { ok: false, configured: false, operation, error: 'wallet not configured' };
	}
	let url: URL;
	try {
		url = new URL('/wallet/v1', base.startsWith('https') ? base : `https://${base}`);
	} catch {
		return { ok: false, configured: false, operation, error: 'invalid EWIN_WALLET_URL' };
	}
	if (url.protocol !== 'https:') {
		return { ok: false, configured: false, operation, error: 'wallet URL must be HTTPS' };
	}
	const body = JSON.stringify({ version: 1, platformId, operation, subject, key, ...input });
	const timestamp = String(Date.now());
	const secret = await crypto.subtle.importKey('raw', new TextEncoder().encode(serviceKey), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
	const signature = await crypto.subtle.sign('HMAC', secret, new TextEncoder().encode(`${timestamp}.${body}`));
	const hex = Array.from(new Uint8Array(signature))
		.map((b) => b.toString(16).padStart(2, '0'))
		.join('');
	try {
		const response = await fetch(url, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json', 'X-Ewin-Timestamp': timestamp, 'X-Ewin-Signature': hex },
			body,
			signal: AbortSignal.timeout(15_000)
		});
		if (!response.ok) {
			return { ok: false, configured: true, operation, error: `hub responded ${response.status}` };
		}
		return { ok: true, configured: true, operation, detail: await response.json() };
	} catch (error) {
		return {
			ok: false,
			configured: true,
			operation,
			error: error instanceof Error ? error.message : 'wallet bridge unreachable'
		};
	}
}
