<script lang="ts">
import '../app.css';
import { onMount } from 'svelte';
import { studio } from '$lib/store.svelte';
import Toast from '$lib/components/Toast.svelte';
import type { Snippet } from 'svelte';

let { children }: { children: Snippet } = $props();

onMount(() => {
	studio.init();
	// PWA: register the offline shell in production builds only.
	if (!import.meta.env.DEV && 'serviceWorker' in navigator) {
		navigator.serviceWorker.register('/sw.js').catch(() => {
			// Offline support is progressive — never block the app on it.
		});
	}
});
</script>

{@render children()}
<Toast />
