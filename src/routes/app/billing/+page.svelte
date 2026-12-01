<script lang="ts">
import { onMount } from 'svelte';
import { studio } from '$lib/store.svelte';
import { BOOK_PRICE_NAIRA, naira, nairaCost, NGN } from '$lib/money';
import Icon from '$lib/components/Icon.svelte';
import PageHeader from '$lib/components/PageHeader.svelte';

const ws = $derived(studio.state.workspace);

let wallet = $state<{ configured: boolean; ok?: boolean; balanceKobo: number | null; currency?: string } | null>(null);
let walletLoading = $state(true);

onMount(async () => {
	if (!studio.session) {
		walletLoading = false;
		wallet = { configured: false, balanceKobo: null };
		return;
	}
	try {
		const res = await fetch('/api/wallet/balance', { credentials: 'same-origin' });
		wallet = (await res.json()) as { configured: boolean; ok?: boolean; balanceKobo: number | null; currency?: string };
	} catch {
		wallet = { configured: false, balanceKobo: null };
	} finally {
		walletLoading = false;
	}
});

function openHub() {
	studio.notify('Opening the E-WIN hub wallet — top up there, then return; the next unlock quotes live.');
	window.open('https://ewinproject.org/wallet', '_blank', 'noopener,noreferrer');
}
</script>

<svelte:head><title>Billing — Scriptora</title></svelte:head>

<PageHeader eyebrow="Billing" title="₦5,000 per finished e-book. Nothing before that." description="Scriptora is NGN-only. Creating, drafting, editing and cover design are free. Reading the first three pages is free. Unlocking a completed e-book — the full manuscript and every download format — is a one-time ₦5,000 from your E-WIN central wallet.">
	<span class="chip chip-success"><Icon name="check-circle" size={12} /> NGN · Nigeria Naira</span>
	<button class="btn btn-secondary" onclick={openHub}><Icon name="external" size={14} /> E-WIN hub wallet</button>
</PageHeader>

<div class="grid min-w-0 gap-5 xl:grid-cols-[1.35fr_.8fr]">
	<div class="min-w-0 space-y-5">
		<!-- pricing model -->
		<div class="card overflow-hidden border-gold/20">
			<div class="bg-gradient-to-br from-gold/[0.08] via-transparent to-transparent p-5 sm:p-6">
				<div class="flex flex-wrap items-start justify-between gap-4">
					<div>
						<div class="flex items-center gap-2">
							<span class="chip chip-gold">Pay per e-book</span>
							<span class="text-[10.5px] text-faint">{NGN} · settled via E-WIN central wallet</span>
						</div>
						<div class="mt-3 flex items-baseline gap-2">
							<span class="font-display text-[44px] leading-none text-ink">{naira(BOOK_PRICE_NAIRA)}</span>
							<span class="text-[12px] text-muted">/ completed e-book</span>
						</div>
						<p class="mt-1.5 text-[11px] text-faint">Charged once when you unlock a completed book · failed unlock attempts are refunded automatically</p>
					</div>
					<div class="text-right">
						<p class="text-[9px] uppercase tracking-[0.12em] text-faint">Wallet balance</p>
						{#if walletLoading}
							<p class="mt-1 mono text-[13px] text-faint">Checking…</p>
						{:else if wallet?.configured && wallet.ok}
							<p class="mt-1 mono text-[15px] text-ink">{naira((wallet.balanceKobo ?? 0) / 100)}</p>
							<p class="mt-0.5 text-[9.5px] text-faint">E-WIN central wallet · live</p>
						{:else if wallet?.configured}
							<p class="mt-1 mono text-[13px] text-warning">Unavailable</p>
							<p class="mt-0.5 text-[9.5px] text-faint">Bridge unreachable — retry shortly</p>
						{:else}
							<p class="mt-1 mono text-[13px] text-muted">{naira(BOOK_PRICE_NAIRA)} / e-book</p>
							<p class="mt-0.5 text-[9.5px] text-faint">Wallet bridge activating — request access from any book’s export page</p>
						{/if}
					</div>
				</div>
				<div class="mt-5 grid gap-3 sm:grid-cols-3">
					{#each [
						['1 · Write for free', 'Create books, run the drafting pipeline, edit and design covers. No charge at any step.'],
						['2 · Export to publish', 'Build the validated EPUB 3 or print-ready PDF — that is the completed e-book.'],
						['3 · ₦5,000 debited', 'The E-WIN central wallet is charged at export; a receipt lands in your ledger instantly.']
					] as [k, v]}
						<div class="rounded-lg border border-line bg-white/[0.02] p-3">
							<p class="text-[10px] font-semibold text-gold">{k}</p>
							<p class="mt-1 text-[10.5px] leading-relaxed text-muted">{v}</p>
						</div>
					{/each}
				</div>
			</div>
			<div class="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-3">
				<p class="text-[10px] text-faint">All amounts in Nigeria Naira (NGN). Source formats (MD, HTML, TXT, JSON) are free.</p>
				<a class="btn btn-secondary btn-sm" href="https://ewinproject.org" target="_blank" rel="noreferrer"><Icon name="external" size={12} /> Top up in the hub</a>
			</div>
		</div>

		<!-- usage -->
		<div class="card p-5">
			<div class="flex items-center justify-between">
				<h2 class="font-display text-[19px] text-ink">This workspace</h2>
				<span class="text-[9.5px] text-faint">No subscriptions · no seat fees</span>
			</div>
			<div class="mt-5 grid gap-3 sm:grid-cols-3">
				{#each [['Words this month', ws.wordsThisMonth.toLocaleString()], ['E-books published', String(ws.invoices.filter((i) => i.status === 'paid').length)], ['Production spend', nairaCost(studio.runs.reduce((s, r) => s + r.cost, 0))]] as [k, v]}
					<div class="rounded-lg border border-line bg-white/[0.02] p-3">
						<p class="text-[8.5px] uppercase tracking-[0.1em] text-faint">{k}</p>
						<p class="mt-1 font-display text-[20px] text-ink">{v}</p>
					</div>
				{/each}
			</div>
		</div>

		<!-- debit ledger -->
		<div class="card min-w-0 overflow-hidden">
			<div class="border-b border-line px-5 py-3.5">
				<h2 class="font-display text-[18px] text-ink">Debit ledger</h2>
			</div>
			<div class="overflow-x-auto">
				<table class="w-full min-w-[560px] text-left">
					<thead><tr class="border-b border-line text-[8.5px] uppercase tracking-[0.08em] text-faint"><th class="px-5 py-2 font-medium">Receipt</th><th class="px-3 py-2 font-medium">Date</th><th class="px-3 py-2 font-medium">Description</th><th class="px-3 py-2 font-medium">Amount</th><th class="px-3 py-2 font-medium">Status</th></tr></thead>
					<tbody>
						{#each ws.invoices as inv}
							<tr class="table-row">
								<td class="mono px-5 py-3 text-[10px] text-ink">{inv.number}</td>
								<td class="px-3 py-3 text-[9.5px] text-faint">{new Date(inv.date).toLocaleDateString('en-NG', { month: 'short', day: 'numeric', year: 'numeric' })}</td>
								<td class="px-3 py-3 text-[10px] text-muted">{inv.description}</td>
								<td class="mono px-3 py-3 text-[10px] text-ink">{naira(inv.amount)}</td>
								<td class="px-3 py-3"><span class="chip !px-1.5 !py-0 !text-[8px] chip-success capitalize">{inv.status}</span></td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</div>
	</div>

	<!-- rail -->
	<div class="min-w-0 space-y-4">
		<div class="card p-5">
			<h3 class="text-[12px] font-semibold text-ink">E-WIN central wallet</h3>
			<div class="mt-3 space-y-2 text-[10.5px]">
				<p class="text-ink">{studio.user?.name ?? 'Your studio'}</p>
				<p class="text-muted">{studio.user?.email ?? 'amara@venn.co'}</p>
				<p class="text-faint">Platform ID · scriptora</p>
				<p class="text-faint">Settlement currency · NGN</p>
			</div>
			<a class="btn btn-secondary btn-sm mt-3 w-full" href="https://ewinproject.org" target="_blank" rel="noreferrer"><Icon name="external" size={12} /> Open hub wallet</a>
		</div>

		<div class="card p-5">
			<h3 class="text-[12px] font-semibold text-ink">Wallet terms</h3>
			<ul class="mt-3 space-y-2 text-[9.5px] leading-relaxed text-muted">
				<li>Each completed e-book unlocks for ₦5,000 (NGN only).</li>
				<li>Unlocking quotes, holds and settles once from your central wallet.</li>
				<li>Failed unlock attempts refund the hold automatically.</li>
				<li>Receipts are recorded here and in the E-WIN hub ledger.</li>
				<li>Disputes route through the E-WIN hub support desk.</li>
			</ul>
		</div>

		<div class="card p-5">
			<h3 class="text-[12px] font-semibold text-ink">Workspace seats</h3>
			<div class="mt-3 space-y-2">
				<div class="flex items-center justify-between text-[10px]">
					<span class="text-muted">{studio.user?.name ?? 'Not signed in'}</span><span class="text-faint">Owner</span>
				</div>
				{#if studio.state.workspace.seats > 1}
					<p class="text-[10px] text-faint">{studio.state.workspace.seats - 1} collaborator seat{studio.state.workspace.seats - 1 === 1 ? '' : 's'} available on request.</p>
				{/if}
			</div>
			<p class="mt-3 text-[9px] text-faint">Collaboration is free — only unlocked e-books are charged.</p>
		</div>
	</div>
</div>
