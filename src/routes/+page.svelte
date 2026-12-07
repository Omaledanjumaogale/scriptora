<script lang="ts">
import BookCover from '$lib/components/BookCover.svelte';
import Icon from '$lib/components/Icon.svelte';
import { goto } from '$app/navigation';
import { SITE } from '$lib/config';
import type { CoverDesign } from '$lib/types';
import { SPECIALISTS } from '$lib/roster';
import { BOOK_PRICE_KOBO, PREVIEW_PAGES, REFERRAL_COMMISSION_KOBO, nairaKobo } from '$lib/money';

let menuOpen = $state(false);

/** Agent count and prices come from the same constants the product enforces. */
const agentCount = SPECIALISTS.length;
const agentWord = agentCount === 12 ? 'Twelve' : String(agentCount);
const price = nairaKobo(BOOK_PRICE_KOBO);

/** Static showcase covers — no workspace data is read on the marketing page. */
type Showcase = { title: string; subtitle: string; author: string; cover: Pick<CoverDesign, 'palette' | 'motif' | 'typography'>; label: string };
const showcase: Showcase[] = [
	{ label: 'Series', title: 'The Salthouse', subtitle: 'A novel of inheritance', author: 'A. Venn', cover: { palette: 'parchment', motif: 'arch', typography: 'classic' } },
	{ label: 'Literary fiction', title: 'The Cartographer of Quiet Places', subtitle: 'A novel', author: 'A. Venn', cover: { palette: 'midnight', motif: 'constellation', typography: 'editorial' } },
	{ label: 'Nonfiction', title: 'The Attention Economy', subtitle: 'Notes on a scarce mind', author: 'N. Okoro', cover: { palette: 'oxide', motif: 'grid', typography: 'modern' } }
];

let design = $state(1);
const selected = $derived(showcase[design]);

const steps = [
	{ n: '01', title: 'Tell us the book you can already see', body: 'A brief, a voice sample, a half-finished outline — or just a subject you cannot stop thinking about. Idea Intake turns it into a promise, an audience, and a market position.' },
	{ n: '02', title: 'Approve the blueprint, not a blank page', body: 'Story bible, canon locks, character system, chapter architecture and scene circuits arrive before a single word of prose. You approve the plan once; every specialist works from it.' },
	{ n: '03', title: 'Let the studio draft, then keep control', body: 'Drafting, continuity, line editing, pacing, fact checks and cover design run as discrete, inspectable passes. Pause at any gate. Nothing ships without your signature.' },
	{ n: '04', title: 'Export a real book, not a text file', body: 'EPUB 3 with front matter, print-ready PDF at your trim size, Markdown, HTML and a complete JSON archive. Covers, spine, copyright, back matter — production ready.' }
];

const pillars = [
	{ icon: 'brain', title: 'Story bible & canon locks', body: 'Characters, world rules, timeline, glossary and locked invariants. Every chapter is checked against canon before it is allowed to ship.', tag: 'From LibriScribe + writing-template-for-ai' },
	{ icon: 'agents', title: `${agentWord} specialist agents`, body: `${SPECIALISTS.map((s) => s.name).join(', ')}. Narrow roles, explicit permissions.`, tag: 'From LibriScribe multi-agent system' },
	{ icon: 'layers', title: 'Fractal scene architecture', body: 'Each scene must complete a circuit of change: want, crossing, search, find, cost, return, change. The craft engine audits every scene before drafting.', tag: 'From the fractal scene protocol' },
	{ icon: 'feather', title: 'Voice preservation', body: 'AI-ism suppression and semantic-gradient passes protect the sentence. Genre routing disables the rules that would mislead nonfiction or poetry.', tag: 'From prose-quality protocols' },
	{ icon: 'target', title: 'Market intelligence', body: 'Comparable titles, keyword opportunity, price bands, demand signals and a chapter-level cost estimate — before you commit the budget.', tag: 'From the KDP research toolkit' },
	{ icon: 'palette', title: 'Cover & interior design', body: 'Six palettes, six motif systems, four type directions. Front, back and spine, with a real typographic system — not a stock template.', tag: 'Harmonized from every cover workflow' },
	{ icon: 'file', title: 'Production-grade export', body: 'EPUB 3, print PDF, Markdown, HTML, TXT and JSON. Front matter, copyright, TOC, acknowledgements and colophon assembled automatically.', tag: 'From book-generator compile pipeline' },
	{ icon: 'shield', title: 'Enterprise governance', body: 'Seat management, role permissions, provider allow-lists, cost caps, audit trail, human approval gates and workspace-level data controls.', tag: 'Scriptora enterprise layer' }
];

const faqs = [
	{ q: 'Is this a toy that writes one generic chapter?', a: 'No. Scriptora is a production line: a locked story bible, scene-level architecture, a drafting pipeline with a persistent voice anchor, and editorial passes that run as separate, inspectable stages. Your workspace starts empty, and every manuscript in it is one you commissioned.' },
	{ q: 'Can I use my own model provider?', a: 'Yes. Bring OpenAI, Anthropic, Google, OpenRouter, Bedrock or a self-hosted endpoint. The Studio Engine is included for local drafting, and every agent can be routed to a different model with a fallback chain and a per-run budget cap.' },
	{ q: 'What does an e-book cost?', a: `${price} once per completed e-book, charged from your E-WIN central wallet when you unlock it. The first ${PREVIEW_PAGES} pages of every book are free, and everything before the unlock is free too: creating books, drafting with all ${agentCount} specialists, editing, cover design and previews. Your referrer earns ${nairaKobo(REFERRAL_COMMISSION_KOBO)} on that unlock. All money on the platform is in Nigeria Naira.` },
	{ q: 'Do I own the copyright?', a: 'You own the manuscript, the cover, the exports and the underlying project data. Scriptora claims no rights over your work and does not train on your manuscripts. Human authorship and disclosure obligations remain yours to manage in your market.' },
	{ q: 'How does the continuity engine actually work?', a: 'Every project maintains a story bible with locked canon, a narrative graph of entities and events, and a set of invariants. Before a chapter is accepted, the auditor resolves references against that graph and raises findings by severity. High-severity findings require a human decision.' },
	{ q: 'Can my team work together?', a: 'Owners, editors, authors and viewers have distinct permissions. Editorial comments, approvals and version history are attributed. The audit log records who changed what and which agent produced it.' }
];

let openFaq = $state(0);

</script>

<svelte:head>
	<title>Scriptora — The Enterprise AI Publishing Studio</title>
	<meta name="description" content="Blueprint, draft, edit, design and export complete books with an orchestrated team of specialist agents. Scriptora is the enterprise publishing studio." />
</svelte:head>

<main class="min-h-screen overflow-hidden bg-canvas text-ink">
	<!-- nav -->
	<header class="fixed inset-x-0 top-0 z-40 border-b border-white/[0.06] bg-canvas/75 backdrop-blur-xl [padding-top:env(safe-area-inset-top)]">
		<div class="mx-auto flex h-16 max-w-[1240px] items-center gap-4 px-5">
			<a href="/" class="flex items-center gap-2.5">
				<span class="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-gold to-gold-deep text-[#201607]">
					<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
						<path d="M5 3h11a3 3 0 0 1 3 3v15H8a3 3 0 0 1-3-3z" /><path d="M9 8h6M9 12h6M9 16h3" />
					</svg>
				</span>
				<span class="font-display text-[1.25rem] tracking-tight">Scriptora</span>
			</a>
			<nav class="ml-6 hidden items-center gap-6 text-[0.92rem] text-muted md:flex">
				<a class="transition hover:text-ink" href="#platform">Platform</a>
				<a class="transition hover:text-ink" href="#how">How it works</a>
				<a class="transition hover:text-ink" href="#pricing">Pricing</a>
				<a class="transition hover:text-ink" href="#faq">FAQ</a>
			</nav>
			<div class="ml-auto flex items-center gap-2">
				<a href="/login" class="btn btn-ghost hidden sm:inline-flex">Sign in</a>
				<a href="/login" class="btn btn-primary">Enter the studio <Icon name="arrow-right" size={14} /></a>
				<button class="btn btn-ghost p-2 md:hidden" onclick={() => (menuOpen = !menuOpen)} aria-label="Menu"><Icon name="menu" size={18} /></button>
			</div>
		</div>
		{#if menuOpen}
			<div class="border-t border-line px-5 py-3 md:hidden">
				<div class="grid gap-2 text-[0.94rem] text-muted">
					<a href="#platform" onclick={() => (menuOpen = false)}>Platform</a>
					<a href="#how" onclick={() => (menuOpen = false)}>How it works</a>
					<a href="#pricing" onclick={() => (menuOpen = false)}>Pricing</a>
					<a href="#faq" onclick={() => (menuOpen = false)}>FAQ</a>
				</div>
			</div>
		{/if}
	</header>

	<!-- hero -->
	<section class="grain relative overflow-hidden pt-32 sm:pt-40">
		<div class="pointer-events-none absolute inset-0">
			<div class="absolute left-[-10%] top-[8%] h-[300px] w-[300px] rounded-full bg-gold/[0.07] blur-[90px] sm:h-[420px] sm:w-[420px] lg:left-[8%] lg:h-[520px] lg:w-[520px] lg:blur-[130px]"></div>
			<div class="absolute right-[-8%] top-[30%] h-[260px] w-[260px] rounded-full bg-teal/[0.05] blur-[80px] sm:h-[380px] sm:w-[380px] lg:right-[4%] lg:h-[460px] lg:w-[460px] lg:blur-[120px]"></div>
			<div class="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-gold/25 to-transparent"></div>
		</div>

		<div class="relative mx-auto grid min-w-0 max-w-[1240px] gap-14 px-5 pb-20 lg:grid-cols-[1.05fr_.95fr] lg:items-center lg:gap-8">
			<div class="rise-in min-w-0">
				<div class="mb-5 inline-flex items-center gap-2 rounded-full border border-gold/20 bg-gold/[0.06] px-3 py-1.5 text-[0.84rem] font-medium uppercase tracking-[0.14em] text-gold">
					<span class="h-1.5 w-1.5 rounded-full bg-gold pulse-dot"></span>
					Enterprise publishing studio · 2026
				</div>
				<h1 class="font-display text-[2.75rem] leading-[1.02] tracking-[-0.02em] sm:text-[3.75rem] lg:text-[4.25rem]">
					Write the book.<br />
					<span class="shimmer-text">Run the studio.</span>
				</h1>
				<p class="mt-6 max-w-[540px] text-[0.96rem] leading-relaxed text-muted sm:text-[1rem]">
					Scriptora harmonizes the best of seven book-generation systems into one enterprise studio: a locked story bible, {agentCount} specialist agents, scene-level craft protocols, market intelligence, cover design and production-grade export.
				</p>
				<p class="mt-3 max-w-[520px] text-[0.94rem] leading-relaxed text-faint">
					Not a prompt in a text box. A governed pipeline from concept to EPUB — with human approval at every gate.
				</p>
				<div class="mt-7 flex flex-wrap items-center gap-3">
					<a href="/login" class="btn btn-primary btn-lg">Start publishing <Icon name="arrow-up-right" size={15} /></a>
					<a href="#how" class="btn btn-secondary btn-lg">See the pipeline</a>
				</div>
				<div class="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-[0.86rem] text-faint">
					<span class="flex items-center gap-1.5"><Icon name="check" size={13} class="text-teal" /> Free to start — no card</span>
					<span class="flex items-center gap-1.5"><Icon name="check" size={13} class="text-teal" /> Full manuscript included</span>
					<span class="flex items-center gap-1.5"><Icon name="check" size={13} class="text-teal" /> You own the rights</span>
				</div>
			</div>

			<!-- book stage — scales down so headline + covers fit a 320px phone -->
			<div class="relative mx-auto flex w-full min-w-0 max-w-[520px] flex-col items-center justify-center lg:max-w-none">
				<div class="pointer-events-none absolute h-[250px] w-[250px] rounded-full border border-white/[0.04] sm:h-[360px] sm:w-[360px]"></div>
				<div class="pointer-events-none absolute hidden h-[480px] w-[480px] rounded-full border border-white/[0.03] sm:block"></div>
				<div class="relative flex h-[268px] w-full min-w-0 items-center justify-center overflow-hidden sm:h-[380px] lg:h-[450px]">
					<div class="flex min-w-0 max-w-full origin-center scale-[.62] items-end justify-center sm:scale-[.82] lg:scale-100">
						<div class="translate-y-6 -rotate-[9deg] opacity-75 blur-[0.2px] transition-transform duration-500 hover:-translate-y-1 hover:rotate-[-7deg]">
							<BookCover {...showcase[0]} size="sm" />
						</div>
						<div class="relative z-10 -mx-5 -translate-y-2 rotate-[2deg] shadow-2xl transition-transform duration-500 hover:-translate-y-4">
							<BookCover {...showcase[1]} size="md" />
						</div>
						<div class="translate-y-8 rotate-[8deg] opacity-85 transition-transform duration-500 hover:-translate-y-1 hover:rotate-[6deg]">
							<BookCover {...showcase[2]} size="sm" />
						</div>
					</div>
				</div>
				<div class="-mt-1 flex items-center gap-2 rounded-full border border-line bg-panel/90 px-3.5 py-1.5 text-[0.8rem] text-muted shadow-xl backdrop-blur sm:text-[0.84rem]">
					<span class="h-1.5 w-1.5 rounded-full bg-teal"></span>
					<span class="mono">{PREVIEW_PAGES}</span> pages free · <span class="mono">{price}</span> to unlock
				</div>
			</div>
		</div>

		<!-- metrics strip -->
		<div class="relative border-y border-line bg-canvas-2/60">
			<div class="mx-auto grid max-w-[1240px] grid-cols-2 divide-x divide-line px-5 sm:grid-cols-4">
				{#each [['7', 'systems harmonized'], [String(agentCount), 'specialist agents'], ['8', 'craft protocols'], ['6', 'export formats']] as [n, label]}
					<div class="px-4 py-6 text-center">
						<p class="font-display text-[1.75rem] text-ink">{n}</p>
						<p class="mt-0.5 text-[0.84rem] uppercase tracking-[0.12em] text-faint">{label}</p>
					</div>
				{/each}
			</div>
		</div>
	</section>

	<!-- cover lab -->
	<section class="cv-auto mx-auto max-w-[1240px] px-5 py-20">
		<div class="grid gap-10 lg:grid-cols-[.9fr_1.1fr] lg:items-center">
			<div>
				<p class="eyebrow">Design system</p>
				<h2 class="mt-3 font-display text-[2rem] leading-tight sm:text-[2.5rem]">A cover that looks like it belongs in a bookshop.</h2>
				<p class="mt-4 max-w-[460px] text-[0.95rem] leading-relaxed text-muted">
					Six palettes. Six motif systems. Four typographic directions. Every cover is generated from the book's own themes, then rendered as a real front, back and spine — no stock templates, no AI-art mush.
				</p>
				<div class="mt-6 flex flex-wrap gap-2">
					{#each showcase as cover, index}
						<button
							class="chip transition {design === index ? 'chip-gold' : ''}"
							onclick={() => (design = index)}
						>{cover.label}</button>
					{/each}
				</div>
				<div class="mt-7 grid max-w-[380px] grid-cols-2 gap-3 text-[0.86rem] text-muted">
					<span class="flex items-center gap-2"><Icon name="check" size={13} class="text-teal" /> Front, back & spine</span>
					<span class="flex items-center gap-2"><Icon name="check" size={13} class="text-teal" /> Typographic hierarchy</span>
					<span class="flex items-center gap-2"><Icon name="check" size={13} class="text-teal" /> Series consistency</span>
					<span class="flex items-center gap-2"><Icon name="check" size={13} class="text-teal" /> Print-safe palettes</span>
				</div>
			</div>
			<div class="flex items-center justify-center gap-5 rounded-2xl border border-line bg-gradient-to-b from-white/[0.03] to-transparent p-8">
				<BookCover title={selected.title} subtitle={selected.subtitle} author={selected.author} cover={selected.cover} size="lg" />
				<div class="hidden flex-col gap-5 sm:flex">
					<div class="rounded-lg border border-line bg-panel-3 px-4 py-3">
						<p class="text-[0.78rem] uppercase tracking-[0.16em] text-faint">Palette</p>
						<p class="mt-1 text-[0.9rem] capitalize text-ink">{selected.cover.palette}</p>
					</div>
					<div class="rounded-lg border border-line bg-panel-3 px-4 py-3">
						<p class="text-[0.78rem] uppercase tracking-[0.16em] text-faint">Motif</p>
						<p class="mt-1 text-[0.9rem] capitalize text-ink">{selected.cover.motif}</p>
					</div>
					<div class="rounded-lg border border-line bg-panel-3 px-4 py-3">
						<p class="text-[0.78rem] uppercase tracking-[0.16em] text-faint">Typography</p>
						<p class="mt-1 text-[0.9rem] capitalize text-ink">{selected.cover.typography}</p>
					</div>
				</div>
			</div>
		</div>
	</section>

	<!-- platform -->
	<section id="platform" class="cv-auto relative border-y border-line bg-canvas-2/40 py-20">
		<div class="mx-auto max-w-[1240px] px-5">
			<div class="max-w-[680px]">
				<p class="eyebrow">Everything, harmonized</p>
				<h2 class="mt-3 font-display text-[2rem] leading-tight sm:text-[2.62rem]">Seven systems. One coherent studio.</h2>
				<p class="mt-4 text-[0.95rem] leading-relaxed text-muted">
					We kept the best mechanism from every project and removed the seams. The result is one pipeline with one canon, one voice anchor and one production record.
				</p>
			</div>
			<div class="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
				{#each pillars as p}
					<div class="card card-hover flex flex-col p-5">
						<span class="mb-4 flex h-9 w-9 items-center justify-center rounded-lg border border-gold/20 bg-gold/[0.07] text-gold"><Icon name={p.icon} size={17} /></span>
						<h3 class="text-[0.95rem] font-semibold text-ink">{p.title}</h3>
						<p class="mt-2 flex-1 text-[0.9rem] leading-relaxed text-muted">{p.body}</p>
						<p class="mt-4 border-t border-line pt-3 text-[0.8rem] uppercase tracking-[0.08em] text-faint">{p.tag}</p>
					</div>
				{/each}
			</div>
		</div>
	</section>

	<!-- how -->
	<section id="how" class="cv-auto mx-auto max-w-[1240px] px-5 py-20">
		<div class="grid gap-12 lg:grid-cols-[.8fr_1.2fr]">
			<div>
				<p class="eyebrow">The pipeline</p>
				<h2 class="mt-3 font-display text-[2rem] leading-tight sm:text-[2.62rem]">From a sentence to a shelf-ready book.</h2>
				<p class="mt-4 text-[0.95rem] leading-relaxed text-muted">
					Each stage is a gate, not a checkbox. You can stop, inspect, reroute a model, rewrite the canon, or hand the manuscript to a human editor at any point.
				</p>
				<div class="mt-7 rounded-xl border border-line bg-panel p-4">
					<div class="flex items-center gap-2 text-[0.86rem] text-muted">
						<Icon name="shield" size={14} class="text-teal" /> Human approval required
					</div>
					<p class="mt-2 text-[0.88rem] leading-relaxed text-faint">High-severity continuity findings and every publication action pause the pipeline until a named human resolves them.</p>
				</div>
			</div>
			<div class="space-y-0">
				{#each steps as s, i}
					<div class="relative flex gap-5 pb-8">
						{#if i < steps.length - 1}<span class="absolute left-[19px] top-10 h-full w-px bg-line"></span>{/if}
						<span class="relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-gold/25 bg-canvas font-mono text-[0.82rem] text-gold">{s.n}</span>
						<div class="pt-0.5">
							<h3 class="font-display text-[1.18rem] text-ink">{s.title}</h3>
							<p class="mt-1.5 max-w-[560px] text-[0.92rem] leading-relaxed text-muted">{s.body}</p>
						</div>
					</div>
				{/each}
			</div>
		</div>
	</section>

	<!-- evidence -->
	<section class="cv-auto border-y border-line bg-canvas-2/40 py-16">
		<div class="mx-auto max-w-[1240px] px-5">
			<div class="grid gap-6 md:grid-cols-3">
				{#each [
					{ k: 'Free preview', v: '3 pages', note: 'Every reader can open a book before paying' },
					{ k: 'Specialist agents', v: String(agentCount), note: 'Narrow roles, shared canon, human gates' },
					{ k: 'Cost per finished e-book', v: price, note: 'One-time, from your E-WIN central wallet' }
				] as stat}
					<div class="card p-5">
						<p class="text-[0.82rem] uppercase tracking-[0.14em] text-faint">{stat.k}</p>
						<p class="mt-2 font-display text-[2rem] text-ink">{stat.v}</p>
						<p class="mt-1 text-[0.86rem] text-muted">{stat.note}</p>
					</div>
				{/each}
			</div>
			<p class="mt-4 text-[0.82rem] text-faint">Platform capabilities, not customer data. Your studio starts empty and fills with your own work.</p>
		</div>
	</section>

	<!-- pricing -->
	<section id="pricing" class="cv-auto relative overflow-hidden py-20">
		<div class="pointer-events-none absolute left-1/2 top-1/2 h-[500px] w-[700px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-gold/[0.05] blur-[120px]"></div>
		<div class="relative mx-auto max-w-[1000px] px-5">
			<div class="text-center">
				<p class="eyebrow">Pay per finished book.</p>
				<h2 class="mt-3 font-display text-[2.12rem] leading-tight sm:text-[2.75rem]">{price} per e-book. Nothing until it's done.</h2>
				<p class="mx-auto mt-4 max-w-[560px] text-[0.95rem] leading-relaxed text-muted">
					No subscriptions, seat fees or credit packs. Every completed e-book unlocks for {price}, charged once from your E-WIN central wallet. Drafting, editing and design are free — you pay only when you decide to keep the finished book.
				</p>
			</div>
			<div class="mt-10 overflow-hidden rounded-2xl border border-gold/20 bg-gradient-to-b from-gold/[0.07] to-panel shadow-[0_30px_100px_-30px_rgba(224,184,114,.25)]">
				<div class="grid lg:grid-cols-[1fr_320px]">
					<div class="p-7 sm:p-9">
						<div class="flex items-center gap-2">
							<span class="chip chip-gold">Pay per e-book</span>
							<span class="text-[0.86rem] text-faint">NGN · Nigeria Naira only</span>
						</div>
						<div class="mt-4 flex items-baseline gap-2">
							<span class="font-display text-[3.25rem] leading-none text-ink">{price}</span>
							<span class="text-[0.94rem] text-muted">/ completed e-book</span>
						</div>
						<p class="mt-2 text-[0.9rem] text-faint">First {PREVIEW_PAGES} pages free · one-time {price} charge from your E-WIN central wallet</p>
						<div class="mt-7 grid gap-x-8 gap-y-2.5 sm:grid-cols-2">
							{#each ['Unlimited drafts, edits & covers — free', `All ${agentCount} specialist agents, free`, 'All 8 craft protocols, free', 'Market & keyword intelligence, free', `First ${PREVIEW_PAGES} pages of every book — free`, `${price} once, when you unlock`, 'EPUB 3, print PDF & source files included', 'Wallet receipt on every unlock', 'Refunded automatically on failed charges', 'Ecosystem-wide wallet, one balance'] as f}
								<span class="flex items-start gap-2 text-[0.9rem] text-muted"><Icon name="check" size={13} class="mt-0.5 shrink-0 text-teal" /> {f}</span>
							{/each}
						</div>
					</div>
					<div class="flex flex-col justify-center border-t border-gold/15 bg-canvas/40 p-7 lg:border-l lg:border-t-0">
						<p class="text-[0.9rem] leading-relaxed text-muted">Sign in, create your first book and let the studio draft it. Read the opening pages free, then unlock the finished e-book when you are ready to publish.</p>
						<a href="/login" class="btn btn-primary btn-lg mt-5 w-full">Sign in to publish</a>
						<a href="/login" class="btn btn-secondary mt-2 w-full">Sign in & connect wallet</a>
						<p class="mt-4 text-center text-[0.82rem] leading-relaxed text-faint">All amounts in Nigeria Naira (NGN). Wallet debits settle through the E-WIN central hub.</p>
					</div>
				</div>
			</div>
		</div>
	</section>

	<!-- faq -->
	<section id="faq" class="cv-auto mx-auto max-w-[900px] px-5 py-20">
		<div class="text-center">
			<p class="eyebrow">Questions</p>
			<h2 class="mt-3 font-display text-[2rem] sm:text-[2.5rem]">The honest answers.</h2>
		</div>
		<div class="mt-9 divide-y divide-line rounded-2xl border border-line bg-panel/60">
			{#each faqs as f, i}
				<div>
					<button class="flex w-full items-center gap-4 px-5 py-4 text-left" onclick={() => (openFaq = openFaq === i ? -1 : i)}>
						<span class="flex-1 text-[0.95rem] font-medium text-ink">{f.q}</span>
						<Icon name="chevron-down" size={15} class="shrink-0 text-faint transition-transform {openFaq === i ? 'rotate-180' : ''}" />
					</button>
					{#if openFaq === i}
						<p class="max-w-[760px] px-5 pb-5 text-[0.92rem] leading-relaxed text-muted">{f.a}</p>
					{/if}
				</div>
			{/each}
		</div>
	</section>

	<!-- CTA -->
	<section class="cv-auto mx-auto max-w-[1240px] px-5 pb-20">
		<div class="grain relative overflow-hidden rounded-3xl border border-line bg-gradient-to-br from-panel-2 via-panel to-canvas px-6 py-14 text-center sm:px-12">
			<div class="pointer-events-none absolute left-1/2 top-0 h-[300px] w-[600px] -translate-x-1/2 rounded-full bg-gold/[0.08] blur-[100px]"></div>
			<div class="relative">
				<p class="eyebrow">Your next book is already in there</p>
				<h2 class="mx-auto mt-3 max-w-[640px] font-display text-[2rem] leading-tight sm:text-[2.75rem]">Stop prompting. Start publishing.</h2>
				<p class="mx-auto mt-4 max-w-[480px] text-[0.94rem] leading-relaxed text-muted">Sign in, brief your first title, and read the opening {PREVIEW_PAGES} pages free. One unlock of {price} releases the finished e-book and every download format.</p>
				<div class="mt-7 flex flex-wrap justify-center gap-3">
					<a class="btn btn-primary btn-lg" href="/login">Open your workspace <Icon name="arrow-right" size={15} /></a>
				</div>
			</div>
		</div>
	</section>

	<footer class="border-t border-line">
		<div class="mx-auto flex max-w-[1240px] flex-col gap-6 px-5 py-8 sm:flex-row sm:items-center">
			<div class="flex items-center gap-2.5">
				<span class="flex h-7 w-7 items-center justify-center rounded-md bg-gradient-to-br from-gold to-gold-deep text-[#201607]"><Icon name="feather" size={14} /></span>
				<span class="font-display text-[1.06rem]">Scriptora</span>
			</div>
			<p class="text-[0.86rem] text-faint">The enterprise publishing studio. Harmonized from open book-generation systems, rebuilt as one governed pipeline.</p>
			<div class="flex flex-wrap gap-5 text-[0.86rem] text-muted sm:ml-auto">
				<a href="#platform" class="hover:text-ink">Platform</a>
				<a href="#pricing" class="hover:text-ink">Pricing</a>
				<a href="/login" class="hover:text-ink">Sign in</a>
				<a href={SITE.ewinEcosystem} class="hover:text-gold" target="_blank" rel="noreferrer">E-WIN ecosystem ↗</a>
			</div>
		</div>
		<div class="border-t border-line px-5 py-4 text-center text-[0.82rem] text-faint">© 2026 Scriptora · Part of the <a class="underline decoration-line-strong underline-offset-2 hover:text-gold" href={SITE.ewinHub} target="_blank" rel="noreferrer">E-WIN Project Ecosystem</a> · Live Convex state, AGNES generation and Cloudflare edge delivery.</div>
	</footer>
</main>