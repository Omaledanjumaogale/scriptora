<script lang="ts">
import { onMount } from 'svelte';
import { goto } from '$app/navigation';
import { studio } from '$lib/store.svelte';
import Icon from '$lib/components/Icon.svelte';

// Agent fleet monitoring moved into the super-admin console (/admin · Agents).
onMount(() => {
	if (studio.session?.isSuperAdmin) goto('/admin', { replaceState: true });
	else goto('/app', { replaceState: true });
});
</script>

<svelte:head><title>Specialists moved — Scriptora</title></svelte:head>

<div class="flex min-h-[60vh] flex-col items-center justify-center gap-3 px-5 text-center">
	<Icon name="agents" size={22} class="text-gold" />
	<p class="font-display text-[22px] text-ink">The agent roster moved to the admin console</p>
	<p class="max-w-[420px] text-[12px] text-muted">Operator dashboards now live in the super-admin console. Redirecting you…</p>
	<a class="btn btn-primary btn-sm" href="/admin">Open admin console</a>
</div>
