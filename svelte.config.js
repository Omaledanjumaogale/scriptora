import adapter from '@sveltejs/adapter-cloudflare';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

/**
 * Scriptora is a static-first application: every page is prerendered as a
 * self-contained HTML shell, hydration pulls live state through `/api/*`, and
 * the Cloudflare Worker only handles those API routes.
 *
 * `routes.include: ['/api/*']` keeps auth callbacks, Convex state, AGNES
 * generation, R2 assets and admin endpoints on the protected backend path
 * while every page load is served as a static asset — no Worker invocation.
 * `fallback: 'spa'` turns the 404 page into a full app shell, so deep links
 * to routes created at runtime (a new book, for example) hydrate client-side
 * instead of dying as plain-text "Not Found" responses when the shared
 * Functions allowance is exhausted.
 *
 * The demo app stays fully client-side; `platformProxy: { persist: false }`
 * keeps Wrangler's emulation in-memory so a stale `.wrangler` SQLite lock can
 * never block `npm run dev`.
 */
/** @type {import('@sveltejs/kit').Config} */
const config = {
	preprocess: vitePreprocess(),
	kit: {
		adapter: adapter({
			fallback: 'spa',
			routes: {
				include: ['/api/*'],
				exclude: ['<all>']
			},
			platformProxy: { persist: false }
		}),
		prerender: {
			// Book routes are created at runtime by the studio, so the crawler
			// never sees them; they are served by the SPA fallback shell.
			handleUnseenRoutes: 'ignore'
		},
		alias: {
			$lib: './src/lib'
		}
	}
};

export default config;
