import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { runtimeEnv } from '$lib/server/env';

/** VAPID public key for browser push subscription (safe to expose). */
export const GET: RequestHandler = async (event) => {
	const env = runtimeEnv(event);
	const publicKey = env.VAPID_PUBLIC_KEY ?? env.PUBLIC_VAPID_KEY ?? '';
	return json({ configured: Boolean(publicKey), publicKey: publicKey || undefined });
};
