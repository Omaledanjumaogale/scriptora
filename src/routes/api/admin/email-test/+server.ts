import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { readAdmin } from '$lib/server/session';
import { sendEmailDirect } from '$lib/server/resend';

export const POST: RequestHandler = async (event) => {
	const admin = await readAdmin(event);
	if (!admin) return json({ error: 'admin session required' }, { status: 401 });
	const result = await sendEmailDirect(event, {
		to: admin.email,
		subject: 'Scriptora live integration check',
		html: `<p>This is a live deliverability test from <strong>scriptora.ewinproject.org</strong>.</p><p>Resend delivery, Cloudflare Pages, R2 storage and the AGNES model registry are configured server-side.</p>`
	});
	if (!result.ok) return json({ error: result.error ?? 'Email failed' }, { status: 502 });
	return json({ ok: true, id: result.id });
};
