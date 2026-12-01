/**
 * Optional web push. Scriptora's in-app notifications work with no permission
 * at all; push is an opt-in upgrade that needs the browser to grant
 * Notification permission and the deployment to hold VAPID keys.
 */
export type PushState = 'unsupported' | 'denied' | 'granted' | 'default';

export function pushSupported(): boolean {
	return typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}

export function pushPermission(): PushState {
	if (!pushSupported()) return 'unsupported';
	return Notification.permission as PushState;
}

function b64ToBytes(base64: string): Uint8Array<ArrayBuffer> {
	const padding = '='.repeat((4 - (base64.length % 4)) % 4);
	const raw = atob((base64 + padding).replace(/-/g, '+').replace(/_/g, '/'));
	const bytes = new Uint8Array(new ArrayBuffer(raw.length));
	for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
	return bytes;
}

async function key(): Promise<{ configured: boolean; publicKey?: string }> {
	try {
		const res = await fetch('/api/push/key', { credentials: 'same-origin' });
		return (await res.json()) as { configured: boolean; publicKey?: string };
	} catch {
		return { configured: false };
	}
}

export async function enablePush(): Promise<{ ok: boolean; reason?: string }> {
	if (!pushSupported()) return { ok: false, reason: 'This browser does not support push notifications.' };
	const config = await key();
	if (!config.configured || !config.publicKey) {
		return { ok: false, reason: 'Push keys are not provisioned on this deployment yet. In-app notifications still work.' };
	}
	const permission = await Notification.requestPermission();
	if (permission !== 'granted') return { ok: false, reason: 'Notification permission was not granted.' };
	const registration = await navigator.serviceWorker.ready;
	const existing = await registration.pushManager.getSubscription();
	const subscription =
		existing ??
		(await registration.pushManager.subscribe({
			userVisibleOnly: true,
			applicationServerKey: b64ToBytes(config.publicKey)
		}));
	const res = await fetch('/api/push/subscribe', {
		method: 'POST',
		credentials: 'same-origin',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify(subscription.toJSON())
	});
	if (!res.ok) return { ok: false, reason: 'The subscription could not be stored. Try again later.' };
	return { ok: true };
}

export async function disablePush(): Promise<void> {
	if (!pushSupported()) return;
	try {
		const registration = await navigator.serviceWorker.ready;
		const subscription = await registration.pushManager.getSubscription();
		await subscription?.unsubscribe();
		await fetch('/api/push/unsubscribe', { method: 'POST', credentials: 'same-origin' });
	} catch {
		/* best effort */
	}
}
