import type { RequestEvent } from '@sveltejs/kit';
import { runtimeEnv } from './env';

/**
 * Server-side relay to GuruBot — the E-WIN Agentic Workspace Operating System.
 * The console token never reaches the browser; every call is made with the
 * operator's session and the platform's service credential.
 */
export function gurubotConfig(event: RequestEvent) {
	const env = runtimeEnv(event);
	const baseUrl = (env.GURUBOT_CONSOLE_URL ?? 'https://gurubot.ewinproject.org').replace(/\/$/, '');
	const token = env.GURUBOT_CONSOLE_TOKEN ?? '';
	return { configured: Boolean(token), baseUrl, token };
}

export type GurubotResult = {
	configured: boolean;
	ok: boolean;
	status: number;
	data: Record<string, unknown>;
};

export async function gurubotRelay(event: RequestEvent, payload: Record<string, unknown>, timeoutMs = 25_000): Promise<GurubotResult> {
	const { configured, baseUrl, token } = gurubotConfig(event);
	if (!configured) {
		return { configured: false, ok: false, status: 503, data: { error: 'GURUBOT_CONSOLE_TOKEN is not configured on this deployment.' } };
	}
	try {
		const response = await fetch(`${baseUrl}/api/agent-console`, {
			method: 'POST',
			headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
			body: JSON.stringify(payload),
			signal: AbortSignal.timeout(timeoutMs)
		});
		const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
		return { configured: true, ok: response.ok, status: response.status, data };
	} catch (error) {
		return {
			configured: true,
			ok: false,
			status: 502,
			data: { error: error instanceof Error ? error.message : 'GuruBot relay failed' }
		};
	}
}
