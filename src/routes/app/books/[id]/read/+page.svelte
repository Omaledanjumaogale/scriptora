<script lang="ts">
import { page } from '$app/state';
import { goto } from '$app/navigation';
import { studio } from '$lib/store.svelte';
import { countWords } from '$lib/engine';
import { unlockBook } from '$lib/unlock';
import { PaymentUnavailableError, walletStatus } from '$lib/billing';
import { BOOK_PRICE_KOBO, PREVIEW_PAGES, nairaKobo } from '$lib/money';
import Icon from '$lib/components/Icon.svelte';
import BookCover from '$lib/components/BookCover.svelte';

type ReaderPage = { chapterId: string; chapter: string; number: number; text: string; words: number };

const id = $derived(page.params.id ?? '');
const book = $derived(studio.books.find((b) => b.id === id));
const unlocked = $derived(Boolean(book && studio.isEntitled(book.id)));
const price = nairaKobo(BOOK_PRICE_KOBO);

/** Words per page: generous enough to read on a phone without scrolling. */
const WORDS_PER_PAGE = 260;

function paginate(): ReaderPage[] {
	if (!book) return [];
	const pages: ReaderPage[] = [];
	for (const chapter of book.chapters) {
		const clean = chapter.content.trim();
		if (!clean) continue;
		const words = clean.split(/\s+/);
		for (let offset = 0, n = 1; offset < words.length; offset += WORDS_PER_PAGE, n++) {
			pages.push({
				chapterId: chapter.id,
				chapter: chapter.title,
				number: n,
				text: words.slice(offset, offset + WORDS_PER_PAGE).join(' '),
				words: Math.min(WORDS_PER_PAGE, words.length - offset)
			});
		}
	}
	return pages;
}

const pages = $derived(paginate());
const total = $derived(pages.length);
const free = $derived(Math.min(PREVIEW_PAGES, total));
let index = $state(0);
const current = $derived(pages[Math.min(index, Math.max(0, total - 1))]);
const blocked = $derived(!unlocked && index >= free);

let unlocking = $state(false);
let paymentsReady = $state<boolean | null>(null);
let tocOpen = $state(false);

$effect(() => {
	if (paymentsReady !== null) return;
	void walletStatus().then((status) => (paymentsReady = status.configured));
});

function turn(delta: number) {
	index = Math.min(Math.max(0, index + delta), Math.max(0, total - 1));
	if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function unlock() {
	if (!book) return;
	unlocking = true;
	try {
		await unlockBook(book.id, book.title);
	} catch (error) {
		if (error instanceof PaymentUnavailableError) {
			studio.notify('Wallet payments are activating. Request access from the export page.', 'info');
		} else {
			studio.notify(error instanceof Error ? error.message : 'Could not unlock this book', 'error');
		}
	} finally {
		unlocking = false;
	}
}

function openChapter(chapterId: string) {
	const first = pages.findIndex((p) => p.chapterId === chapterId);
	if (first < 0) return;
	index = unlocked ? first : Math.min(first, free - 1);
	tocOpen = false;
}
</script>

<svelte:head><title>Read — {book?.title ?? 'Book'}</title></svelte:head>

<div class="reader min-w-0" data-reading-theme={studio.preferences.reading.theme}>
	<div class="mx-auto max-w-[900px]">
		<!-- header -->
		<div class="mb-4 flex flex-wrap items-center gap-2">
			<button class="btn btn-ghost btn-sm" onclick={() => goto(`/app/books/${id}`)}><Icon name="arrow-left" size={14} /> Book</button>
			<div class="ml-auto flex items-center gap-2">
				{#if !unlocked}<span class="chip chip-gold"><Icon name="lock" size={9} /> Free preview · {free} of {total || '—'} pages</span>
				{:else}<span class="chip chip-success"><Icon name="check" size={9} /> Full book unlocked</span>{/if}
				<button class="btn btn-secondary btn-sm" onclick={() => (tocOpen = !tocOpen)} aria-expanded={tocOpen} aria-label="Table of contents"><Icon name="library" size={13} /> Contents</button>
			</div>
		</div>

		{#if tocOpen}
			<div class="card mb-4 max-h-[320px] overflow-y-auto p-2">
				{#each book?.chapters ?? [] as chapter}
					<button class="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition hover:bg-white/[0.04]" onclick={() => openChapter(chapter.id)}>
						<span class="mono text-[0.78rem] text-faint">{String(chapter.number).padStart(2, '0')}</span>
						<span class="min-w-0 flex-1 truncate text-[0.9rem] text-ink">{chapter.title}</span>
						{#if !unlocked && pages.findIndex((p) => p.chapterId === chapter.id) >= free}<Icon name="lock" size={11} class="text-faint" />{/if}
					</button>
				{/each}
			</div>
		{/if}

		{#if !current}
			<div class="card p-10 text-center">
				<span class="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-line bg-white/[0.03] text-gold"><Icon name="feather" size={20} /></span>
				<h1 class="mt-4 font-display text-[1.38rem] text-ink">This manuscript has no prose yet.</h1>
				<p class="mx-auto mt-2 max-w-[46ch] text-[0.9rem] leading-relaxed text-muted">Run the drafting pipeline, then come back to read the first three pages before unlocking the completed e-book.</p>
				<a class="btn btn-primary btn-sm mt-5" href={`/app/books/${id}/studio`}><Icon name="sparkles" size={13} /> Open the studio</a>
			</div>
		{:else if blocked}
			<div class="card relative overflow-hidden border-gold/25 bg-gradient-to-br from-gold/[0.08] via-panel to-panel p-6 sm:p-8">
				<div class="pointer-events-none absolute -right-10 -top-10 h-[220px] w-[220px] rounded-full bg-gold/[0.09] blur-[70px]"></div>
				<div class="relative flex flex-col gap-5 sm:flex-row sm:items-center">
					{#if book}<div class="mx-auto shrink-0 sm:mx-0"><BookCover book={book} size="sm" width={110} /></div>{/if}
					<div class="min-w-0 flex-1 text-center sm:text-left">
						<p class="eyebrow">Preview complete</p>
						<h1 class="mt-1 font-display text-[1.5rem] leading-tight text-ink sm:text-[1.75rem]">You’ve read the first {free} pages.</h1>
						<p class="mt-2 text-[0.9rem] leading-relaxed text-muted">
							Unlock the complete e-book for <strong class="text-gold">{price}</strong>, charged once from your E-WIN central wallet. It includes the full manuscript plus EPUB, print PDF and editable source.
						</p>
						<div class="mt-4 flex flex-wrap items-center justify-center gap-2 sm:justify-start">
							<button class="btn btn-primary" onclick={unlock} disabled={unlocking}>
								{#if unlocking}<Icon name="loader" size={14} class="animate-spin" /> Contacting E-WIN wallet…{:else}<Icon name="wallet" size={14} /> Pay {price} & keep reading{/if}
							</button>
							<a class="btn btn-secondary" href={`/app/books/${id}/exports`}><Icon name="download" size={14} /> Unlock & download</a>
						</div>
						{#if paymentsReady === false}
							<p class="mt-3 text-[0.82rem] leading-relaxed text-warning/90">Wallet payments are activating on this deployment — request access from the export page and the operator will unlock this title.</p>
						{/if}
					</div>
				</div>
			</div>
		{:else}
			<article class="reader-surface mx-auto max-w-[68ch] px-1 py-2 sm:px-6">
				<p class="eyebrow text-center">{current.chapter}</p>
				<h1 class="mt-2 text-center font-display text-[1.5rem] leading-tight text-ink sm:text-[1.88rem]">{book?.title}</h1>
				<p class="mt-1 text-center text-[0.82rem] uppercase tracking-[0.18em] text-faint">{book?.author}</p>
				<div class="prose-reader mt-7" style="font-size: var(--reader-font-size, 19px); line-height: var(--reader-line-height, 1.75);">
					{#each current.text.split(/(?<=[.!?])\s+(?=[A-Z“"])/).reduce((acc: string[][], sentence) => {
						const last = acc[acc.length - 1];
						if (last && last.join(' ').length < 420) last.push(sentence); else acc.push([sentence]);
						return acc;
					}, []).slice(0, 8) as paragraph}
						<p class="mb-5">{paragraph.join(' ')}</p>
					{/each}
				</div>
				<p class="mt-6 text-center text-[0.8rem] uppercase tracking-[0.2em] text-faint">Page {index + 1} of {total}</p>
			</article>

			<!-- controls -->
			<div class="sticky bottom-[calc(env(safe-area-inset-bottom)+4.5rem)] z-20 mx-auto mt-4 flex max-w-[520px] items-center gap-2 rounded-2xl border border-line bg-canvas-2/95 p-2 shadow-[0_18px_40px_-12px_rgba(0,0,0,.8)] backdrop-blur-xl lg:bottom-4">
				<button class="btn btn-secondary btn-sm flex-1" onclick={() => turn(-1)} disabled={index === 0}><Icon name="arrow-left" size={13} /> Previous</button>
				<div class="flex flex-col items-center px-2">
					<span class="mono text-[0.82rem] text-ink">{index + 1}/{total}</span>
					{#if !unlocked}<span class="text-[0.75rem] uppercase tracking-[0.14em] text-gold">preview</span>{/if}
				</div>
				{#if !unlocked && index + 1 >= free}
					<button class="btn btn-primary btn-sm flex-1" onclick={unlock} disabled={unlocking}><Icon name="lock" size={12} /> Unlock</button>
				{:else}
					<button class="btn btn-primary btn-sm flex-1" onclick={() => turn(1)} disabled={index >= total - 1}>Next <Icon name="arrow-right" size={13} /></button>
				{/if}
			</div>
			<div class="mt-3 h-1 overflow-hidden rounded-full bg-white/[0.06]">
				<div class="h-full rounded-full bg-gradient-to-r from-gold to-gold-deep transition-all" style="width: {total ? Math.round(((index + 1) / total) * 100) : 0}%"></div>
			</div>
			<p class="mt-2 text-center text-[0.78rem] text-faint">{countWords(current.text).toLocaleString()} words on this page · {book ? countWords(book.chapters.map((c) => c.content).join(' ')).toLocaleString() : 0} in the manuscript</p>
		{/if}
	</div>
</div>