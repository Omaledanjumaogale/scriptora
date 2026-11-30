import type { RequestEvent } from '@sveltejs/kit';
import { runtimeEnv } from './env';

/**
 * Direct Resend integration — transactional email is sent from the Pages
 * server (Cloudflare edge) and does not depend on the Convex control plane
 * (E-WIN data-egress policy: keep the Convex surface thin). The API key stays
 * server-side; this module is never imported from browser code.
 */
export async function sendEmailDirect(
	event: RequestEvent,
	input: { to: string; subject: string; html: string }
): Promise<{ ok: boolean; id?: string; error?: string }> {
	const env = runtimeEnv(event);
	const key = env.RESEND_API_KEY;
	const from = env.RESEND_FROM_EMAIL ?? 'Scriptora <hello@ewinproject.org>';
	if (!key) return { ok: false, error: 'RESEND_API_KEY not configured' };
	try {
		const res = await fetch('https://api.resend.com/emails', {
			method: 'POST',
			headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
			body: JSON.stringify({ from, to: [input.to], subject: input.subject, html: input.html }),
			signal: AbortSignal.timeout(15_000)
		});
		const body = (await res.json()) as { id?: string; message?: string };
		if (!res.ok) return { ok: false, error: body.message ?? `resend ${res.status}` };
		return { ok: true, id: body.id };
	} catch (error) {
		return { ok: false, error: error instanceof Error ? error.message : 'resend unreachable' };
	}
}

/** Best-effort welcome email for a fresh sign-in — never blocks the session. */
export async function sendWelcomeEmail(event: RequestEvent, to: string, name: string, provider: string): Promise<void> {
	const result = await sendEmailDirect(event, {
		to,
		subject: 'Welcome to Scriptora — your publishing studio is live',
		html: `<div style="font-family:Helvetica,Arial,sans-serif;max-width:560px"><h2 style="color:#201607">Welcome, ${name}.</h2><p>Your Scriptora workspace is active, signed in through <strong>${provider}</strong>.</p><p>Open <a href="https://scriptora.ewinproject.org/app">scriptora.ewinproject.org/app</a> to start. Publishing is ₦5,000 per completed e-book, settled from your E-WIN central wallet.</p><p style="color:#6b7484;font-size:12px">Scriptora · E-WIN Project Ecosystem</p></div>`
	});
	if (!result.ok) console.warn('welcome email not delivered:', result.error);
}
