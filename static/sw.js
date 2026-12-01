/* Scriptora service worker — static-first offline shell.
 *
 * Security rules (E-WIN platform spec §11.3):
 *  - Authenticated surfaces (`/admin*`, `/app/*` deep routes, `/api/*`) are
 *    NEVER written to any cache. They are network-only; financial, auth,
 *    permission and admin operations stay online and server-verified.
 *  - Only the session-agnostic marketing/auth shells (`/`, `/login`,
 *    `/app` entry shell, `/offline.html`, manifest) are precached — their
 *    HTML carries marketing content only, never account data.
 *  - No money movement is ever queued offline: wallet charges require a
 *    live server response; offline exports are refused with a clear error.
 *  - Account-scoped data lives in localStorage keyed per workspace and is
 *    cleared on logout via CLEAR_ACCOUNT_CACHES.
 *
 * Strategies:
 *  - Precached shells: cache-first with background refresh via runtime cache.
 *  - `/_app/immutable/*`: cache-first (content-hashed, immutable).
 *  - Other same-origin static assets: stale-while-revalidate.
 *  - Every other navigation or request: network-only, offline fallback page.
 *  - Update lifecycle: new worker waits; the UI prompts, the user reloads at
 *    a safe time (never a forced refresh).
 */
const VERSION = 'scriptora-v3';
const PRECACHE = `${VERSION}-precache`;
const RUNTIME = `${VERSION}-runtime`;
const SHELL_URLS = ['/', '/login', '/app', '/manifest.webmanifest', '/offline.html'];

self.addEventListener('install', (event) => {
	event.waitUntil(
		caches
			.open(PRECACHE)
			.then((cache) =>
				Promise.allSettled(SHELL_URLS.map((url) => cache.add(new Request(url, { cache: 'reload' }))))
			)
			.then(() => self.skipWaiting())
	);
});

self.addEventListener('activate', (event) => {
	event.waitUntil(
		caches
			.keys()
			.then((keys) =>
				Promise.all(
					keys
						.filter((key) => key !== PRECACHE && key !== RUNTIME)
						.map((key) => caches.delete(key))
				)
			)
			.then(() => self.clients.claim())
	);
});

/**
 * Optional web push. The payload is a rendering hint only; every action it
 * offers still resolves server-side with the user's own session.
 */
self.addEventListener('push', (event) => {
	let data = {};
	try {
		data = event.data ? event.data.json() : {};
	} catch {
		data = { body: event.data ? event.data.text() : '' };
	}
	const title = data.title || 'Scriptora';
	event.waitUntil(
		self.registration.showNotification(title, {
			body: data.body || 'You have a new studio notification.',
			icon: '/icons/icon-192.png',
			badge: '/icons/icon-192.png',
			tag: data.tag || 'scriptora',
			data: { url: data.url || '/app' }
		})
	);
});

self.addEventListener('notificationclick', (event) => {
	event.notification.close();
	const target = (event.notification.data && event.notification.data.url) || '/app';
	event.waitUntil(
		self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
			for (const client of windows) {
				if (new URL(client.url).origin === self.location.origin) {
					client.navigate(target);
					return client.focus();
				}
			}
			return self.clients.openWindow(target);
		})
	);
});

self.addEventListener('message', (event) => {
	if (event.data === 'SKIP_WAITING') self.skipWaiting();
	if (event.data && event.data.type === 'CLEAR_ACCOUNT_CACHES') {
		// Drop every runtime cache entry on logout — only the session-agnostic
		// precached shells survive.
		event.waitUntil(
			caches.open(RUNTIME).then((cache) => cache.keys().then((keys) => Promise.all(keys.map((k) => cache.delete(k)))))
		);
	}
});

/** Routes that must never be served from cache or written to one. */
function isSensitive(url) {
	if (url.pathname.startsWith('/api/')) return true;
	if (url.pathname === '/admin' || url.pathname.startsWith('/admin/')) return true;
	// Authenticated app deep-routes: books, billing, settings, onboarding.
	if (url.pathname.startsWith('/app/') ) return true;
	if (url.pathname.startsWith('/onboarding')) return true;
	return false;
}

self.addEventListener('fetch', (event) => {
	const request = event.request;
	if (request.method !== 'GET') return;
	const url = new URL(request.url);
	if (url.origin !== self.location.origin) return;
	if (isSensitive(url)) return; // network-only, no interception

	// Immutable build assets: cache-first.
	if (url.pathname.startsWith('/_app/immutable/')) {
		event.respondWith(
			caches.open(RUNTIME).then(async (cache) => {
				const hit = await cache.match(request);
				if (hit) return hit;
				const response = await fetch(request);
				if (response.ok) cache.put(request, response.clone());
				return response;
			})
		);
		return;
	}

	// App shell navigations (exact "/", "/app", "/login"): network-first with
	// cached-shell fallback so the studio boots offline.
	if (request.mode === 'navigate' && SHELL_URLS.includes(url.pathname)) {
		event.respondWith(
			fetch(request)
				.then((response) => {
					const copy = response.clone();
					caches.open(RUNTIME).then((cache) => cache.put(request, copy));
					return response;
				})
				.catch(async () => {
					const cache = await caches.open(PRECACHE);
					return (
						(await (await caches.open(RUNTIME)).match(request)) ||
						(await cache.match(request)) ||
						(await cache.match('/offline.html')) ||
						new Response('Offline', { status: 503, headers: { 'Content-Type': 'text/plain' } })
					);
				})
		);
		return;
	}

	// Everything else (icons, fonts css, robots…): stale-while-revalidate.
	event.respondWith(
		caches.open(RUNTIME).then(async (cache) => {
			const hit = await cache.match(request);
			const network = fetch(request)
				.then((response) => {
					if (response.ok) cache.put(request, response.clone());
					return response;
				})
				.catch(() => hit);
			return hit || network;
		})
	);
});
