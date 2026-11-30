<script lang="ts">
import '../app.css';
import { onMount } from 'svelte';
import { studio } from '$lib/store.svelte';
import Toast from '$lib/components/Toast.svelte';
import InstallPrompt from '$lib/components/InstallPrompt.svelte';
import type { Snippet } from 'svelte';

let { children }: { children: Snippet } = $props();

onMount(() => {
	studio.init();
	// PWA: register the offline shell in production builds only. A new worker
	// waits until the user reloads from the update prompt — never a forced
	// refresh (spec: reload at a safe time).
	if (!import.meta.env.DEV && 'serviceWorker' in navigator) {
		navigator.serviceWorker
			.register('/sw.js')
			.then((registration) => {
				registration.addEventListener('updatefound', () => {
					const worker = registration.installing;
					if (!worker) return;
					worker.addEventListener('statechange', () => {
						if (worker.state === 'installed' && navigator.serviceWorker.controller) {
							studio.updateReady = true;
						}
					});
				});
			})
			.catch(() => {
				// Offline support is progressive — never block the app on it.
			});
	}
});
</script>

{@render children()}
<Toast />
<InstallPrompt />
