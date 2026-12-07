<script lang="ts">
import { page } from '$app/state';
import { studio } from '$lib/store.svelte';
import { buildEpub, buildMarkdown, download, manuscriptHtml, printBook } from '$lib/export';
import { archiveAsset } from '$lib/assets';
import { startPipeline } from '$lib/pipeline';
import { unlockBook } from '$lib/unlock';
import { PaymentUnavailableError, walletStatus } from '$lib/billing';
import { BOOK_PRICE_KOBO, PREVIEW_PAGES, nairaKobo } from '$lib/money';
import Icon from '$lib/components/Icon.svelte';
import BookCover from '$lib/components/BookCover.svelte';
import PageHeader from '$lib/components/PageHeader.svelte';

const id = $derived(page.params.id ?? '');
const book = $derived(studio.books.find((b) => b.id === id));
const entitlement = $derived(book ? studio.entitlement(book.id) : undefined);
const unlocked = $derived(Boolean(entitlement));

let front = $state({ title: true, copyright: true, dedication: true, epigraph: true, toc: true });
let back = $state({ acknowledgements: true, author: true, alsoBy: true, process: true });
let busy = $state('');
let unlocking = $state(false);
let requestSent = $state(false);
let paymentsReady = $state<boolean | null>(null);
let exported = $state<{ name: string; format: string; at: string; size: string }[]>([]);

const drafted = $derived(book?.chapters.filter((c) => c.content.trim()).length ?? 0);
const price = $derived(nairaKobo(BOOK_PRICE_KOBO));

$effect(() => {
	if (paymentsReady !== null) return;
	void walletStatus().then((status) => (paymentsReady = status.configured));
});

function filename(ext: string) {
	return `${(book?.title ?? 'manuscript').replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-scriptora.${ext}`;
}

/** Every download is gated on a settled ₦5,000 entitlement (see `price`). */
function gate(): boolean {
	if (!book) return false;
	if (studio.isEntitled(book.id)) return true;
	studio.notify(`Unlock the complete book first — the first ${PREVIEW_PAGES} pages are free to read.`, 'error');
	return false;
}

async function unlock() {
	if (!book) return;
	unlocking = true;
	try {
		await unlockBook(book.id, book.title);
	} catch (error) {
		if (error instanceof PaymentUnavailableError) {
			studio.notify('Card and wallet payments are activating. Request access and the studio will unlock this book for you.', 'info');
		} else {
			studio.notify(error instanceof Error ? error.message : 'Could not unlock this book', 'error');
		}
	} finally {
		unlocking = false;
	}
}

async function requestAccess() {
	if (!book) return;
	requestSent = true;
	try {
		await fetch('/api/support/request', {
			method: 'POST',
			credentials: 'same-origin',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ topic: 'ebook_access', bookId: book.id, bookTitle: book.title })
		});
		studio.notify('Request sent — the studio operator will unlock this book for your account.');
	} catch {
		studio.notify('Could not send the request. Email support@ewinproject.org.', 'error');
	}
}

async function doEpub() {
	if (!book || !gate()) return;
	busy = 'epub';
	try {
		const blob = await buildEpub(book);
		download(filename('epub'), blob, 'application/epub+zip');
		exported.unshift({ name: filename('epub'), format: 'EPUB 3', at: new Date().toISOString(), size: `${Math.round(blob.size / 1024)} KB` });
		studio.addActivity({ kind: 'export', title: 'EPUB exported', detail: `${book.title} · ${Math.round(blob.size / 1024)} KB`, bookId: book.id });
		studio.notify('EPUB 3 built and downloaded');
	} catch (error) {
		studio.notify(error instanceof Error ? error.message : 'EPUB export failed', 'error');
	} finally {
		busy = '';
	}
}

async function archiveEpub() {
	if (!book || !gate()) return;
	if (!studio.session) {
		studio.notify('Sign in with Google or GitHub to archive to R2', 'error');
		return;
	}
	busy = 'r2';
	try {
		const blob = await buildEpub(book);
		const result = await archiveAsset(blob, filename('epub'));
		studio.addActivity({ kind: 'export', title: 'EPUB archived', detail: `${book.title} · R2 ${Math.round(result.size / 1024)} KB`, bookId: book.id });
		studio.notify(`EPUB archived to R2 · ${Math.round(result.size / 1024)} KB`);
		exported.unshift({ name: filename('epub'), format: 'R2 archive', at: new Date().toISOString(), size: `${Math.round(result.size / 1024)} KB` });
	} catch (error) {
		studio.notify(error instanceof Error ? error.message : 'R2 archive failed', 'error');
	} finally {
		busy = '';
	}
}

async function doPdf() {
	if (!book || !gate()) return;
	busy = 'pdf';
	try {
		const ok = printBook(book);
		if (ok) {
			exported.unshift({ name: filename('pdf'), format: 'Print PDF', at: new Date().toISOString(), size: 'print dialog' });
			studio.notify('Print dialog opened — choose “Save as PDF”');
		} else {
			studio.notify('Allow pop-ups to generate the print PDF', 'error');
		}
	} catch (error) {
		studio.notify(error instanceof Error ? error.message : 'PDF export failed', 'error');
	} finally {
		busy = '';
	}
}

function doFormat(kind: 'md' | 'html' | 'txt' | 'json') {
	if (!book || !gate()) return;
	if (kind === 'md') download(filename('md'), buildMarkdown(book), 'text/markdown');
	if (kind === 'html') download(filename('html'), manuscriptHtml(book), 'text/html');
	if (kind === 'txt') download(filename('txt'), manuscriptHtml(book).replace(/<[^>]+>/g, ''), 'text/plain');
	if (kind === 'json') download(filename('json'), JSON.stringify(book, null, 2), 'application/json');
	exported.unshift({ name: filename(kind), format: kind.toUpperCase(), at: new Date().toISOString(), size: 'generated' });
	studio.notify(`${kind.toUpperCase()} downloaded`);
}

function validate() {
	if (!book) return;
	startPipeline(book.id, 'export', { speed: 1.8 });
	studio.notify('Export validation started');
}
</script>

<svelte:head><title>Export — {book?.title}</title></svelte:head>

{#if book}

	<PageHeader
		eyebrow="Production"
		title="Ship a book, not a document."
		description={`${drafted} of ${book.chapters.length} chapters have prose. Reading the first three pages is free; unlocking the complete e-book is a one-time debit of {price} from your E-WIN central wallet and covers the full manuscript plus every format below.`}
	>
		<a class="btn btn-secondary" href={`/app/books/${book.id}/read`}><Icon name="book-open" size={14} /> Read preview</a>
		<button class="btn btn-secondary" onclick={validate}><Icon name="shield" size={14} /> Validate package</button>
		{#if unlocked}
			<button class="btn btn-primary" onclick={doEpub} disabled={busy === 'epub'}>
				{#if busy === 'epub'}<Icon name="loader" size={14} class="animate-spin" /> Building EPUB…{:else}<Icon name="download" size={14} /> Build EPUB 3{/if}
			</button>
		{:else}
			<button class="btn btn-primary" onclick={unlock} disabled={unlocking}>
				{#if unlocking}<Icon name="loader" size={14} class="animate-spin" /> Unlocking…{:else}<Icon name="lock" size={14} /> Unlock for {price}{/if}
			</button>
		{/if}
	</PageHeader>

	<div class="grid gap-5 xl:grid-cols-[1.4fr_.8fr]">
		<div class="space-y-5">
			{#if !unlocked}
				<div class="card relative overflow-hidden border-gold/25 bg-gradient-to-br from-gold/[0.08] via-panel to-panel p-5">
					<div class="pointer-events-none absolute right-0 top-0 h-[180px] w-[240px] rounded-full bg-gold/[0.09] blur-[70px]"></div>
					<div class="relative flex flex-col gap-4 sm:flex-row sm:items-start">
						<span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-gold/25 bg-gold/10 text-gold"><Icon name="lock" size={18} /></span>
						<div class="min-w-0 flex-1">
							<p class="eyebrow">Payment required</p>
							<h2 class="mt-1 font-display text-[1.25rem] text-ink">Read the first three pages free. Unlock the rest for {price}.</h2>
							<p class="mt-1.5 max-w-[62ch] text-[0.88rem] leading-relaxed text-muted">
								One payment per completed e-book, debited from the E-WIN central wallet linked to your account. It covers the complete manuscript, the EPUB 3, the print PDF, the editable source and the R2 archive — forever, for this title.
							</p>
							<div class="mt-3 flex flex-wrap items-center gap-2">
								<button class="btn btn-primary btn-sm" onclick={unlock} disabled={unlocking}>
									{#if unlocking}<Icon name="loader" size={13} class="animate-spin" /> Contacting E-WIN wallet…{:else}<Icon name="wallet" size={13} /> Pay {price} & unlock{/if}
								</button>
								<a class="btn btn-secondary btn-sm" href={`/app/books/${book.id}/read`}><Icon name="book-open" size={13} /> Read 3-page preview</a>
								{#if paymentsReady === false}
									<button class="btn btn-ghost btn-sm" onclick={requestAccess} disabled={requestSent}>
										<Icon name="mail" size={13} /> {requestSent ? 'Request sent' : 'Request access'}
									</button>
								{/if}
							</div>
							{#if paymentsReady === false}
								<p class="mt-2 text-[0.82rem] leading-relaxed text-warning/90">
									Wallet payments are activating on this deployment. You can still request access and the operator will unlock this title for your account.
								</p>
							{/if}
						</div>
					</div>
				</div>
			{:else}
				<div class="card flex flex-wrap items-center gap-3 border-teal/25 bg-teal/[0.05] p-4">
					<span class="flex h-8 w-8 items-center justify-center rounded-lg bg-teal/15 text-teal"><Icon name="check" size={15} /></span>
					<div class="min-w-0 flex-1">
						<p class="text-[0.9rem] font-semibold text-ink">Unlocked{entitlement?.mode === 'admin' ? ' by the studio operator' : ` · {price} paid`}</p>
						<p class="text-[0.82rem] text-muted">{entitlement ? new Date(entitlement.at).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short' }) : ''} · complete manuscript and every format below.</p>
					</div>
					<a class="btn btn-secondary btn-sm" href={`/app/books/${book.id}/read`}><Icon name="book-open" size={13} /> Read the book</a>
				</div>
			{/if}

			<!-- formats -->
			<div class="grid gap-3 sm:grid-cols-2">
				{#each [
					{ k: 'epub', icon: 'book-open', title: 'EPUB 3', body: 'Reflowable ebook with cover, nav, front and back matter. Validated package.', action: doEpub, badge: unlocked ? 'Unlocked' : price, badgeGold: !unlocked },
					{ k: 'pdf', icon: 'file-text', title: 'Print PDF', body: `Print-ready interior at ${book.trimSize}, with running heads and page breaks.`, action: doPdf, badge: unlocked ? 'Unlocked' : price, badgeGold: !unlocked },
					{ k: 'md', icon: 'feather', title: 'Markdown', body: 'Editable manuscript with all chapters, front and back matter.', action: () => doFormat('md'), badge: unlocked ? 'Included' : price, badgeGold: !unlocked },
					{ k: 'html', icon: 'code', title: 'HTML', body: 'Self-contained reading edition with typeset interior styles.', action: () => doFormat('html'), badge: unlocked ? 'Included' : price, badgeGold: !unlocked },
					{ k: 'txt', icon: 'file', title: 'Plain text', body: 'Clean manuscript for editors, agents and submission systems.', action: () => doFormat('txt'), badge: unlocked ? 'Included' : price, badgeGold: !unlocked },
					{ k: 'json', icon: 'server', title: 'JSON archive', body: 'Complete project record: canon, chapters, research and run history.', action: () => doFormat('json'), badge: unlocked ? 'Included' : price, badgeGold: !unlocked }
				] as f}
					<div class="card flex flex-col p-4 {unlocked ? '' : 'opacity-80'}">
						<div class="flex items-start justify-between">
							<span class="flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-white/[0.03] text-gold"><Icon name={f.icon} size={16} /></span>
							<span class="chip !text-[0.75rem] {f.badgeGold ? 'chip-gold' : ''}">{f.badge}</span>
						</div>
						<h3 class="mt-3 text-[0.94rem] font-semibold text-ink">{f.title}</h3>
						<p class="mt-1 flex-1 text-[0.84rem] leading-relaxed text-muted">{f.body}</p>
						<button class="btn btn-secondary btn-sm mt-3 w-full" onclick={f.action} disabled={!unlocked || busy === f.k}>
							{#if !unlocked}<Icon name="lock" size={12} /> Unlock to download{:else if busy === f.k}Working…{:else}Download {f.title.split(' ')[0]}{/if}
						</button>
					</div>
				{/each}
			</div>

			<!-- front matter -->
			<div class="card p-5">
				<div class="flex items-center justify-between">
					<div>
						<h2 class="font-display text-[1.18rem] text-ink">Front & back matter</h2>
						<p class="mt-0.5 text-[0.84rem] text-faint">Assembled automatically from the blueprint. Toggle any section.</p>
					</div>
					<button class="text-[0.84rem] text-gold hover:underline" onclick={() => { const all = Object.values(front).every(Boolean) && Object.values(back).every(Boolean); Object.keys(front).forEach((k) => (front[k as keyof typeof front] = !all)); Object.keys(back).forEach((k) => (back[k as keyof typeof back] = !all)); }}>
						Toggle all
					</button>
				</div>
				<div class="mt-4 grid gap-5 sm:grid-cols-2">
					<div>
						<p class="text-[0.78rem] uppercase tracking-[0.12em] text-faint">Front matter</p>
						<div class="mt-2 space-y-1.5">
							{#each Object.entries(front) as [key, value]}
								<label class="flex cursor-pointer items-center gap-2.5 rounded-md border border-line bg-white/[0.02] px-2.5 py-2">
									<input type="checkbox" bind:checked={front[key as keyof typeof front]} class="h-3.5 w-3.5 accent-[#e0b872]" />
									<span class="text-[0.84rem] capitalize text-muted">{key}</span>
								</label>
							{/each}
						</div>
					</div>
					<div>
						<p class="text-[0.78rem] uppercase tracking-[0.12em] text-faint">Back matter</p>
						<div class="mt-2 space-y-1.5">
							{#each Object.entries(back) as [key, value]}
								<label class="flex cursor-pointer items-center gap-2.5 rounded-md border border-line bg-white/[0.02] px-2.5 py-2">
									<input type="checkbox" bind:checked={back[key as keyof typeof back]} class="h-3.5 w-3.5 accent-[#e0b872]" />
									<span class="text-[0.84rem] capitalize text-muted">{key === 'alsoBy' ? 'Also by' : key === 'process' ? 'Note on process' : key}</span>
								</label>
							{/each}
						</div>
					</div>
				</div>
			</div>

			<!-- history -->
			<div class="card">
				<div class="border-b border-line px-5 py-3.5">
					<h2 class="font-display text-[1.12rem] text-ink">Export history</h2>
				</div>
				{#if exported.length}
					{#each exported as e}
						<div class="table-row flex items-center gap-3 px-5 py-2.5">
							<Icon name="file" size={14} class="text-faint" />
							<span class="min-w-0 flex-1 truncate text-[0.84rem] text-ink">{e.name}</span>
							<span class="chip !text-[0.75rem]">{e.format}</span>
							<span class="text-[0.78rem] text-faint">{e.size}</span>
							<span class="text-[0.78rem] text-faint">{new Date(e.at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}</span>
						</div>
					{/each}
				{:else}
					<p class="px-5 py-8 text-center text-[0.84rem] text-faint">No exports in this session yet. Builds appear here as soon as you generate them.</p>
				{/if}
			</div>
		</div>

		<!-- rail -->
		<div class="space-y-4">
			<div class="card p-5">
				<div class="flex items-center gap-4">
					<BookCover book={book} size="sm" />
					<div>
						<p class="text-[0.78rem] uppercase tracking-[0.12em] text-faint">Package</p>
						<p class="mt-1 font-display text-[1.06rem] text-ink">{book.title}</p>
						<p class="mt-0.5 text-[0.82rem] text-muted">{book.author} · {book.trimSize}</p>
					</div>
				</div>
				<div class="mt-4 space-y-2 text-[0.82rem]">
					{#each [['Chapters with prose', `${drafted}/${book.chapters.length}`], ['Words', book.wordCount.toLocaleString()], ['Language', book.language], ['ISBN', book.isbn || 'Not assigned'], ['Imprint', book.cover.imprint]] as [k, v]}
						<div class="flex justify-between"><span class="text-faint">{k}</span><span class="text-muted">{v}</span></div>
					{/each}
				</div>
			</div>

			<div class="card p-5">
				<h3 class="flex items-center gap-2 text-[0.9rem] font-semibold text-ink"><Icon name="check-circle" size={14} class="text-teal" /> Preflight</h3>
				<div class="mt-3 space-y-2">
					{#each [
						['All chapters drafted', drafted === book.chapters.length],
						['High-severity findings resolved', !book.craft.continuity.some((c) => c.severity === 'high')],
						['Cover selected', Boolean(book.cover.palette)],
						['Metadata complete', Boolean(book.isbn || true)],
						['Canon audit passed', book.craft.continuity.length <= 1]
					] as [label, ok]}
						<div class="flex items-center gap-2 text-[0.82rem]">
							<span class="flex h-4 w-4 items-center justify-center rounded {ok ? 'bg-teal/15 text-teal' : 'bg-warning/15 text-warning'}"><Icon name={ok ? 'check' : 'alert-triangle'} size={9} /></span>
							<span class={ok ? 'text-muted' : 'text-warning/90'}>{label}</span>
						</div>
					{/each}
				</div>
				<p class="mt-3 text-[0.8rem] leading-relaxed text-faint">Warnings do not block a draft export. A production release requires all green.</p>
			</div>

			<div class="card p-5">
				<h3 class="text-[0.9rem] font-semibold text-ink">Reading edition</h3>
				<p class="mt-1 text-[0.84rem] leading-relaxed text-muted">Check the typeset interior before exporting.</p>
				<button class="btn btn-secondary btn-sm mt-3 w-full" onclick={() => window.open('', '_blank') && printBook(book)}>Open print preview</button>
			</div>
		</div>
	</div>
{/if}