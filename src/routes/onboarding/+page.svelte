<script lang="ts">
import { studio } from '$lib/store.svelte';
import { goto } from '$app/navigation';
import { BOOK_PRICE_NAIRA } from '$lib/money';
import Icon from '$lib/components/Icon.svelte';

let step = $state(0);
let company = $state('');
let email = $state(studio.user?.email ?? '');
let card = $state('');
let activating = $state(false);

const steps = ['Workspace', 'Plan', 'Confirm'];

function activate() {
	activating = true;
	setTimeout(() => {
		studio.activatePlan(email, company);
		goto('/app');
	}, 900);
}

const included = [
	'Writing, drafting and editing — free',
	'All 12 specialist agents and 8 craft protocols — free',
	'Market, keyword and comparable-title intelligence — free',
	'Cover design system with front / back / spine — free',
	'Editable source exports (MD, HTML, TXT, JSON) — free',
	'₦5,000 per completed e-book (EPUB 3 or print PDF)',
	'Debited from your E-WIN central wallet at export',
	'Receipts and automatic refunds on failed builds'
];
</script>

<svelte:head><title>Activate your Scriptora workspace</title></svelte:head>

<div class="min-h-screen bg-canvas px-5 py-10">
	<div class="mx-auto max-w-[980px]">
		<a href="/" class="mb-8 flex items-center gap-2.5">
			<span class="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-gold to-gold-deep text-[#201607]"><Icon name="feather" size={15} /></span>
			<span class="font-display text-[1.25rem]">Scriptora</span>
			<span class="chip chip-gold ml-1">Pay per e-book</span>
		</a>

		<div class="mb-8 flex items-center gap-3">
			{#each steps as s, i}
				<div class="flex items-center gap-2">
					<span class="flex h-6 w-6 items-center justify-center rounded-full text-[0.82rem] font-semibold {i <= step ? 'bg-gold text-[#201607]' : 'border border-line text-faint'}">
						{#if i < step}<Icon name="check" size={11} />{:else}{i + 1}{/if}
					</span>
					<span class="text-[0.88rem] {i <= step ? 'text-ink' : 'text-faint'}">{s}</span>
				</div>
				{#if i < steps.length - 1}<span class="h-px w-8 bg-line"></span>{/if}
			{/each}
		</div>

		<div class="grid gap-5 lg:grid-cols-[1.25fr_.75fr]">
			<div class="card p-6 sm:p-8">
				{#if step === 0}
					<p class="eyebrow">Step 1 — Workspace</p>
					<h1 class="mt-2 font-display text-[1.88rem] leading-tight">Set up your publishing house.</h1>
					<p class="mt-2 text-[0.94rem] text-muted">This becomes the byline on receipts, exports and the audit trail.</p>
					<div class="mt-6 space-y-4">
						<div>
							<label class="label" for="company">Workspace name</label>
							<input id="company" class="input" bind:value={company} />
						</div>
						<div>
							<label class="label" for="bill">Billing email</label>
							<input id="bill" class="input" type="email" bind:value={email} />
						</div>
						<div class="grid gap-4 sm:grid-cols-2">
							<div>
								<label class="label" for="seats">Seats</label>
								<select id="seats" class="select">
									<option>10 seats — included</option>
									<option>25 seats — contact sales</option>
									<option>50 seats — contact sales</option>
								</select>
							</div>
							<div>
								<label class="label" for="region">Data region</label>
								<select id="region" class="select">
									<option>US East</option>
									<option>EU West</option>
									<option>UK</option>
								</select>
							</div>
						</div>
					</div>
					<div class="mt-7 flex justify-end">
						<button class="btn btn-primary" onclick={() => (step = 1)}>Continue to plan <Icon name="arrow-right" size={14} /></button>
					</div>
				{:else if step === 1}
					<p class="eyebrow">Step 2 — Billing</p>
					<h1 class="mt-2 font-display text-[1.88rem] leading-tight">Pay per finished book.</h1>
					<p class="mt-2 text-[0.94rem] text-muted">Everything before export is free. Each completed, downloadable e-book is ₦5,000 (NGN), debited from your E-WIN central wallet.</p>
					<div class="mt-6 rounded-xl border border-gold/25 bg-gold/[0.05] p-5">
						<div class="flex items-baseline justify-between">
							<div>
								<p class="text-[0.9rem] font-medium text-gold">Scriptora per e-book</p>
								<p class="text-[0.84rem] text-faint">NGN · E-WIN central wallet</p>
							</div>
							<p class="font-display text-[2.12rem] text-ink">{BOOK_PRICE_NAIRA.toLocaleString('en-NG')} ₦</p>
						</div>
						<div class="mt-4 grid gap-2 border-t border-gold/15 pt-4 sm:grid-cols-2">
							{#each included as f}<span class="flex items-start gap-2 text-[0.88rem] text-muted"><Icon name="check" size={12} class="mt-0.5 shrink-0 text-teal" />{f}</span>{/each}
						</div>
					</div>
					<div class="mt-5">
						<label class="label" for="card">E-WIN central wallet</label>
						<div class="relative">
							<input id="card" class="input pr-20" bind:value={card} placeholder="wallet ID" />
							<span class="absolute right-3 top-1/2 -translate-y-1/2 text-[0.82rem] uppercase tracking-wider text-faint">NGN</span>
						</div>
						<p class="mt-1.5 text-[0.82rem] text-faint">Exports quote, hold and settle ₦5,000 per e-book through the E-WIN central hub.</p>
					</div>
					<div class="mt-7 flex items-center justify-between">
						<button class="btn btn-ghost" onclick={() => (step = 0)}><Icon name="arrow-left" size={14} /> Back</button>
						<button class="btn btn-primary" onclick={() => (step = 2)}>Review activation <Icon name="arrow-right" size={14} /></button>
					</div>
				{:else}
					<p class="eyebrow">Step 3 — Confirm</p>
					<h1 class="mt-2 font-display text-[1.88rem] leading-tight">Ready to open the studio.</h1>
					<p class="mt-2 text-[0.94rem] text-muted">You can invite your team and connect providers from Settings after activation.</p>
					<div class="mt-6 divide-y divide-line rounded-xl border border-line">
						{#each [['Workspace', company], ['Billing email', email], ['Billing model', 'Pay per e-book — NGN'], ['Per e-book', `₦${BOOK_PRICE_NAIRA.toLocaleString('en-NG')} · EPUB / print PDF`], ['Wallet', 'E-WIN central wallet'], ['Drafting & editing', 'Free']] as [k, v]}
							<div class="flex items-center justify-between px-4 py-3">
								<span class="text-[0.88rem] text-faint">{k}</span>
								<span class="text-[0.9rem] text-ink">{v}</span>
							</div>
						{/each}
					</div>
					<div class="mt-5 rounded-lg border border-line bg-white/[0.02] p-3.5">
						<p class="flex items-start gap-2 text-[0.86rem] leading-relaxed text-muted"><Icon name="shield" size={14} class="mt-0.5 shrink-0 text-teal" /> Your manuscripts are never used to train models. You retain full copyright and may export or delete all project data at any time.</p>
					</div>
					<div class="mt-7 flex items-center justify-between">
						<button class="btn btn-ghost" onclick={() => (step = 1)} disabled={activating}><Icon name="arrow-left" size={14} /> Back</button>
						<button class="btn btn-primary btn-lg" onclick={activate} disabled={activating}>
							{#if activating}<Icon name="loader" size={15} class="animate-spin" /> Activating…{:else}Activate & enter studio <Icon name="arrow-right" size={15} />{/if}
						</button>
					</div>
				{/if}
			</div>

			<aside class="space-y-4">
				<div class="card p-5">
					<p class="text-[0.82rem] uppercase tracking-[0.14em] text-faint">What you are buying</p>
					<p class="mt-2 font-display text-[1.18rem] leading-snug text-ink">A production line, not a prompt.</p>
					<p class="mt-2 text-[0.88rem] leading-relaxed text-muted">Scriptora replaces the stack of disconnected tools authors use to plan, draft, edit, design and package a book.</p>
					<div class="mt-4 space-y-2.5">
						{#each [['book', 'Unlimited manuscripts'], ['agents', '12 specialists'], ['palette', 'Cover design system'], ['file', '6 export formats'], ['shield', 'Approval & audit']] as [icon, label]}
							<div class="flex items-center gap-2.5 text-[0.88rem] text-muted"><Icon name={icon} size={14} class="text-gold" />{label}</div>
						{/each}
					</div>
				</div>
				<div class="card p-5">
					<p class="text-[0.82rem] uppercase tracking-[0.14em] text-faint">Included in your studio</p>
					<div class="mt-3 space-y-3">
						{#each [['The Cartographer of Silence', '48,620 words · editing'], ['The Attention Ledger', '4 chapters · drafting'], ['Salt Houses', 'series blueprint'], ['The Long Inventory', 'published']] as [t, d]}
							<div>
								<p class="text-[0.88rem] text-ink">{t}</p>
								<p class="text-[0.82rem] text-faint">{d}</p>
							</div>
						{/each}
					</div>
				</div>
			</aside>
		</div>
	</div>
</div>