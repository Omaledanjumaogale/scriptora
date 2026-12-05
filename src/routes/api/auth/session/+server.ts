import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { readAdmin, readUser } from '$lib/server/session';
import { integrationPresence, runtimeEnv } from '$lib/server/env';

export const GET: RequestHandler = async (event) => {
	const [user, admin] = await Promise.all([readUser(event), readAdmin(event)]);
	const env = runtimeEnv(event);
	// Server-verified only: the browser never decides who is an operator. A
	// signed-in user qualifies when the email matches SUPER_ADMIN_EMAIL, or
	// when a valid 12-hour admin session cookie is present.
	const adminEmail = (env.SUPER_ADMIN_EMAIL ?? '').trim().toLowerCase();
	const isSuperAdmin = Boolean(admin) || Boolean(user && adminEmail && user.email.trim().toLowerCase() === adminEmail);
	return json({
		authenticated: Boolean(user),
		user,
		role: user?.role ?? (isSuperAdmin ? 'admin' : null),
		admin: Boolean(admin),
		adminEmail: admin?.email ?? (isSuperAdmin ? user?.email ?? null : null),
		isSuperAdmin,
		live: integrationPresence(env),
		provider: user?.provider ?? null,
		at: new Date().toISOString()
	});
};
