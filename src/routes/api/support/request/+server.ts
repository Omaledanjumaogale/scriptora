import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { readUser } from '$lib/server/session';
import { runtimeEnv, siteOrigin } from '$lib/server/env';
import { putObject } from '$lib/server/r2';
import { sendEmailDirect } from '$lib/server/resend';

/** Access request from a reader whose title is not yet unlocked. */
export const POST: RequestHandler = async (event) => {
	const user = await readUser(event);
	if (!user) return json({ error: 'sign in required' }, { status: 401 });
	const body = (await event.request.json().catch(() => ({}))) as { topic?: string; bookId?: string; bookTitle?: string; message?: string };
	const record = {
		id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
		topic: String(body.topic ?? 'support').slice(0, 60),
		bookId: String(body.bookId ?? '').slice(0, 80),
		bookTitle: String(body.bookTitle ?? '').slice(0, 200),
		message: String(body.message ?? '').slice(0, 2000),
		email: user.email,
		name: user.name,
		at: new Date().toISOString()
	};
	let stored = false;
	try {
		await putObject(event, `support/${record.id}.json`, new TextEncoder().encode(JSON.stringify(record)), 'application/json');
		stored = true;
	} catch {
		/* storage optional — the email below is the primary channel */
	}
	const env = runtimeEnv(event);
	const adminEmail = env.SUPER_ADMIN_EMAIL;
	if (adminEmail) {
		await sendEmailDirect(event, {
			to: adminEmail,
			subject: `[Scriptora] Access request · ${record.bookTitle || record.topic}`,
			html: `<p><strong>${record.name}</strong> (${record.email}) requested access.</p>
<p>Book: ${record.bookTitle || '—'}<br/>Topic: ${record.topic}<br/>Workspace: ${user.workspaceKey}</p>
<p>${record.message}</p>
<p>Open the admin console: <a href="${siteOrigin(event)}/admin">${siteOrigin(event)}/admin</a></p>`
		});
	}
	return json({ ok: true, stored, emailed: Boolean(adminEmail) });
};
