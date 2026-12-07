<script lang="ts">
import { goto } from '$app/navigation';
import { studio } from '$lib/store.svelte';
import { SPECIALISTS, specialistBusy } from '$lib/roster';
import Icon from '$lib/components/Icon.svelte';
import PageHeader from '$lib/components/PageHeader.svelte';

// Derived entirely from live runs: a specialist is working only while a
// pipeline it serves is actually running.
const activeKinds = $derived(studio.runs.filter((r) => r.status === 'running' || r.status === 'queued').map((r) => r.kind ?? ''));
const working = $derived(SPECIALISTS.filter((s) => specialistBusy(s.id, activeKinds)).length);
const runsByAgent = $derived.by(() => {
	const counts: Record<string, number> = {};
	for (const run of studio.runs) {
		const agent = SPECIALISTS.find((s) => s.kind === run.kind);
		if (agent) counts[agent.id] = (counts[agent.id] ?? 0) + 1;
	}
	return counts;
});
</script>

<svelte:head><title>Specialist roster — Scriptora</title></svelte:head>

<PageHeader
	eyebrow="Agent studio"
	title="The specialists behind your book"
	description="Every manuscript is produced by a fixed roster of specialists, each bound to one routing contract and one pipeline. Drafting and editing are free — you only pay when you unlock a finished e-book."
>
	<span class="chip chip-teal"><span class="h-1.5 w-1.5 rounded-full bg-teal"></span>{working} working now</span>
	<button class="btn btn-secondary" onclick={() => goto('/app/studio')}><Icon name="agents" size={14} /> Open Agent Studio</button>
</PageHeader>

<div class="grid min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-3">
	{#each SPECIALISTS as agent}
		{@const busy = specialistBusy(agent.id, activeKinds)}
		<div class="card flex min-w-0 flex-col gap-3 p-4">
			<div class="flex items-start gap-3">
				<span class="grid h-9 w-9 shrink-0 place-items-center rounded-[9px] border border-line bg-white/[0.03] text-gold">
					<Icon name={agent.icon} size={15} />
				</span>
				<div class="min-w-0 flex-1">
					<p class="truncate font-display text-[1rem] text-ink">{agent.name}</p>
					<p class="mono truncate text-[0.7rem] text-faint">{agent.model}</p>
				</div>
				<span class="chip !text-[0.7rem] {busy ? 'chip-gold' : 'chip-teal'}">{busy ? 'Working' : 'Ready'}</span>
			</div>
			<p class="text-[0.84rem] leading-relaxed text-muted">{agent.role}</p>
			<p class="mt-auto text-[0.75rem] text-faint">
				{runsByAgent[agent.id] ?? 0} run{(runsByAgent[agent.id] ?? 0) === 1 ? '' : 's'} on this workspace
			</p>
		</div>
	{/each}
</div>
