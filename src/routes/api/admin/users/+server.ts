import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { readAdmin } from '$lib/server/session';
import { listAccounts } from '$lib/server/accounts';

/**
 * Users view — super-admin only (RBAC). Lists every account in the directory:
 * password, Google, GitHub and hub-SSO members, with their role and activity.
 */
export const GET: RequestHandler = async (event) => {
	const admin = await readAdmin(event);
	if (!admin) return json({ error: 'admin session required' }, { status: 401 });
	try {
		const accounts = await listAccounts(event);
		return json({
			users: accounts.map((a) => ({
				email: a.email,
				name: a.name,
				role: a.role,
				provider: a.provider,
				workspaceKey: a.workspaceKey,
				referredBy: a.referredBy ?? null,
				createdAt: a.createdAt,
				lastSeenAt: a.lastSeenAt ?? null
			})),
			total: accounts.length,
			at: new Date().toISOString()
		});
	} catch {
		return json({ error: 'Account directory is unreachable — R2 unavailable.' }, { status: 503 });
	}
};
