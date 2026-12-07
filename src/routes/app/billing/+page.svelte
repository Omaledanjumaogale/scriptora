<script lang="ts">
import { onMount } from 'svelte';
import { studio } from '$lib/store.svelte';
import { BOOK_PRICE_NAIRA, PREVIEW_PAGES, naira, nairaCost, NGN } from '$lib/money';
import Icon from '$lib/components/Icon.svelte';
import PageHeader from '$lib/components/PageHeader.svelte';

const ws = $derived(studio.state.workspace);

/** One ledger row per unlocked e-book: the real ₦5,000 debit records. */
const ledger = $derived(
	(studio.state.purchases ?? []).map((p) => ({
		number: p.quoteId ?? `${p.bookId.slice(0, 12)}`,
		date: p.at,
		description: p.mode === 'admin' ? `${p.bookTitle} · operator pass` : `${p.bookTitle} · full e-book`,
		amount: p.amountKobo / 100,
		status: p.mode === 'admin' ? 'granted' : 'paid'
	}))
);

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

<PageHeader eyebrow="Billing" title="{naira(BOOK_PRICE_NAIRA)} per finished e-book. Nothing before that." description={`Scriptora is NGN-only. Creating, drafting, editing and cover design are free. Reading the first ${PREVIEW_PAGES} pages is free. Unlocking a completed e-book — the full manuscript and every download format — is a one-time debit of {naira(BOOK_PRICE_NAIRA)} from your E-WIN central wallet.`}>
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
							<span class="text-[0.84rem] text-faint">{NGN} · settled via E-WIN central wallet</span>
						</div>
						<div class="mt-3 flex items-baseline gap-2">
							<span class="font-display text-[2.75rem] leading-none text-ink">{naira(BOOK_PRICE_NAIRA)}</span>
							<span class="text-[0.9rem] text-muted">/ completed e-book</span>
						</div>
						<p class="mt-1.5 text-[0.86rem] text-faint">Charged once when you unlock a completed book · failed unlock attempts are refunded automatically</p>
					</div>
					<div class="text-right">
						<p class="text-[0.78rem] uppercase tracking-[0.12em] text-faint">Wallet balance</p>
						{#if walletLoading}
							<p class="mt-1 mono text-[0.94rem] text-faint">Checking…</p>
						{:else if wallet?.configured && wallet.ok}
							<p class="mt-1 mono text-[0.96rem] text-ink">{naira((wallet.balanceKobo ?? 0) / 100)}</p>
							<p class="mt-0.5 text-[0.8rem] text-faint">E-WIN central wallet · live</p>
						{:else if wallet?.configured}
							<p class="mt-1 mono text-[0.94rem] text-warning">Unavailable</p>
							<p class="mt-0.5 text-[0.8rem] text-faint">Bridge unreachable — retry shortly</p>
						{:else}
							<p class="mt-1 mono text-[0.94rem] text-muted">{naira(BOOK_PRICE_NAIRA)} / e-book</p>
							<p class="mt-0.5 text-[0.8rem] text-faint">Wallet bridge activating — request access from any book’s export page</p>
						{/if}
					</div>
				</div>
				<div class="mt-5 grid gap-3 sm:grid-cols-3">
					{#each [
						['1 · Write for free', 'Create books, run the drafting pipeline, edit and design covers. No charge at any step.'],
						['2 · Export to publish', 'Build the validated EPUB 3 or print-ready PDF — that is the completed e-book.'],
						[`${PREVIEW_PAGES} pages · {naira(BOOK_PRICE_NAIRA)} debited`, 'The E-WIN central wallet is charged at export; a receipt lands in your ledger instantly.']
					] as [k, v]}
						<div class="rounded-lg border border-line bg-white/[0.02] p-3">
							<p class="text-[0.82rem] font-semibold text-gold">{k}</p>
							<p class="mt-1 text-[0.84rem] leading-relaxed text-muted">{v}</p>
						</div>
					{/each}
				</div>
			</div>
			<div class="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-3">
				<p class="text-[0.82rem] text-faint">All amounts in Nigeria Naira (NGN). Source formats (MD, HTML, TXT, JSON) are free.</p>
				<a class="btn btn-secondary btn-sm" href="https://ewinproject.org" target="_blank" rel="noreferrer"><Icon name="external" size={12} /> Top up in the hub</a>
			</div>
		</div>

		<!-- usage -->
		<div class="card p-5">
			<div class="flex items-center justify-between">
				<h2 class="font-display text-[1.18rem] text-ink">This workspace</h2>
				<span class="text-[0.8rem] text-faint">No subscriptions · no seat fees</span>
			</div>
			<div class="mt-5 grid gap-3 sm:grid-cols-3">
				{#each [['Words under management', studio.totalWords.toLocaleString()], ['E-books unlocked', String((studio.state.purchases ?? []).length)], ['Unlock spend', naira((studio.state.purchases ?? []).reduce((s, p) => s + p.amountKobo, 0) / 100)]] as [k, v]}
					<div class="rounded-lg border border-line bg-white/[0.02] p-3">
						<p class="text-[0.75rem] uppercase tracking-[0.1em] text-faint">{k}</p>
						<p class="mt-1 font-display text-[1.25rem] text-ink">{v}</p>
					</div>
				{/each}
			</div>
		</div>

		<!-- debit ledger -->
		<div class="card min-w-0 overflow-hidden">
			<div class="border-b border-line px-5 py-3.5">
				<h2 class="font-display text-[1.12rem] text-ink">Debit ledger</h2>
			</div>
			<div class="overflow-x-auto">
				<table class="w-full min-w-[560px] text-left">
					<thead><tr class="border-b border-line text-[0.75rem] uppercase tracking-[0.08em] text-faint"><th class="px-5 py-2 font-medium">Receipt</th><th class="px-3 py-2 font-medium">Date</th><th class="px-3 py-2 font-medium">Description</th><th class="px-3 py-2 font-medium">Amount</th><th class="px-3 py-2 font-medium">Status</th></tr></thead>
					<tbody>
						{#each ledger as entry}
							<tr class="table-row">
								<td class="mono px-5 py-3 text-[0.82rem] text-ink">{entry.number}</td>
								<td class="px-3 py-3 text-[0.8rem] text-faint">{new Date(entry.date).toLocaleDateString('en-NG', { month: 'short', day: 'numeric', year: 'numeric' })}</td>
								<td class="px-3 py-3 text-[0.82rem] text-muted">{entry.description}</td>
								<td class="mono px-3 py-3 text-[0.82rem] text-ink">{entry.amount ? naira(entry.amount) : '—'}</td>
								<td class="px-3 py-3"><span class="chip !px-1.5 !py-0 !text-[0.75rem] chip-success capitalize">{entry.status}</span></td>
							</tr>
						{:else}
							<tr><td colspan="5" class="px-5 py-8 text-center text-[0.84rem] text-faint">No e-books unlocked yet. You are only charged when you unlock a completed e-book.</td></tr>
						{/each}
					</tbody>
				</table>
			</div>
		</div>
	</div>

	<!-- rail -->
	<div class="min-w-0 space-y-4">
		<div class="card p-5">
			<h3 class="text-[0.9rem] font-semibold text-ink">E-WIN central wallet</h3>
			<div class="mt-3 space-y-2 text-[0.84rem]">
				<p class="text-ink">{studio.user?.name ?? 'Your studio'}</p>
				<p class="text-muted">{studio.user?.email ?? 'Not signed in'}</p>
				<p class="text-faint">Platform ID · scriptora</p>
				<p class="text-faint">Settlement currency · NGN</p>
			</div>
			<a class="btn btn-secondary btn-sm mt-3 w-full" href="https://ewinproject.org" target="_blank" rel="noreferrer"><Icon name="external" size={12} /> Open hub wallet</a>
		</div>

		<div class="card p-5">
			<h3 class="text-[0.9rem] font-semibold text-ink">Wallet terms</h3>
			<ul class="mt-3 space-y-2 text-[0.8rem] leading-relaxed text-muted">
				<li>Each completed e-book unlocks for {naira(BOOK_PRICE_NAIRA)} (NGN only).</li>
				<li>Unlocking quotes, holds and settles once from your central wallet.</li>
				<li>Failed unlock attempts refund the hold automatically.</li>
				<li>Receipts are recorded here and in the E-WIN hub ledger.</li>
				<li>Disputes route through the E-WIN hub support desk.</li>
			</ul>
		</div>

		<div class="card p-5">
			<h3 class="text-[0.9rem] font-semibold text-ink">Workspace seats</h3>
			<div class="mt-3 space-y-2">
				<div class="flex items-center justify-between text-[0.82rem]">
					<span class="text-muted">{studio.user?.name ?? 'Not signed in'}</span><span class="text-faint">Owner</span>
				</div>
				{#if studio.state.workspace.seats > 1}
					<p class="text-[0.82rem] text-faint">{studio.state.workspace.seats - 1} collaborator seat{studio.state.workspace.seats - 1 === 1 ? '' : 's'} available on request.</p>
				{/if}
			</div>
			<p class="mt-3 text-[0.78rem] text-faint">Collaboration is free — only unlocked e-books are charged.</p>
		</div>
	</div>
</div>