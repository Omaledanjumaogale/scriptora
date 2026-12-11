import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

import adapter from '@sveltejs/adapter-cloudflare';
import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

export default defineConfig({
	plugins: [tailwindcss(), sveltekit({ preprocess: vitePreprocess(), adapter: adapter({
			fallback: 'spa',
			routes: {
				include: ['/api/*'],
				exclude: ['<all>']
			},
			platformProxy: { persist: false }
		}), alias: {
			$lib: './src/lib'
		}, prerender: {
			// Book routes are created at runtime by the studio, so the crawler
			// never sees them; they are served by the SPA fallback shell.
			handleUnseenRoutes: 'ignore'
		} })]
});
