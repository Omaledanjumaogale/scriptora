/* Scriptora service worker — static-first offline shell.
 *
 * Strategy:
 *  - HTML navigations: network-first, fall back to the cached copy of the
 *    exact URL, then to the cached `/app` shell so the studio always boots
 *    offline (SvelteKit's client router renders the route from the store).
 *  - `/_app/immutable/*`: cache-first (content-hashed, immutable).
 *  - Other same-origin static assets: stale-while-revalidate.
 *  - `/api/*`: never intercepted — auth, Convex sync, AGNES generation and
 *    R2 assets are always live calls.
 *  - Everything else (different origin): passthrough.
 */
const VERSION = 'scriptora-v1';
const PRECACHE = `${VERSION}-precache`;
const RUNTIME = `${VERSION}-runtime`;
const PRECACHE_URLS = ['/', '/app', '/login', '/manifest.webmanifest', '/offline.html'];

self.addEventListener('install', (event) => {
	event.waitUntil(
		caches
			.open(PRECACHE)
			.then((cache) =>
				Promise.allSettled(PRECACHE_URLS.map((url) => cache.add(new Request(url, { cache: 'reload' }))))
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

self.addEventListener('message', (event) => {
	if (event.data === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
	const request = event.request;
	if (request.method !== 'GET') return;
	const url = new URL(request.url);
	if (url.origin !== self.location.origin) return;
	if (url.pathname.startsWith('/api/')) return;

	if (request.mode === 'navigate') {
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
						(await cache.match(request, { ignoreSearch: true })) ||
						(await (await caches.open(RUNTIME)).match(request, { ignoreSearch: true })) ||
						(await cache.match('/app')) ||
						(await cache.match('/')) ||
						(await cache.match('/offline.html')) ||
						new Response('Offline', { status: 503, headers: { 'Content-Type': 'text/plain' } })
					);
				})
		);
		return;
	}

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
