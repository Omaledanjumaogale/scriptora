<script lang="ts">
import { studio } from '$lib/store.svelte';
import { goto } from '$app/navigation';
import { STAGES } from '$lib/engine';
import { BOOK_PRICE_KOBO, REFERRAL_COMMISSION_KOBO, nairaKobo } from '$lib/money';
import BookCover from '$lib/components/BookCover.svelte';
import Progress from '$lib/components/Progress.svelte';
import Donut from '$lib/components/Donut.svelte';
import Icon from '$lib/components/Icon.svelte';
import Avatar from '$lib/components/Avatar.svelte';
import PageHeader from '$lib/components/PageHeader.svelte';
import { SPECIALISTS } from '$lib/roster';

const firstName = $derived(studio.user?.name?.split(' ')[0] ?? 'Author');
const greeting = $derived(new Date().getHours() < 12 ? 'Good morning' : new Date().getHours() < 17 ? 'Good afternoon' : 'Good evening');
const flagship = $derived(studio.books[0]);
const active = $derived(studio.books.filter((b) => b.status === 'active'));
const live = $derived(studio.liveRuns);
const awaiting = $derived(studio.runs.filter((r) => r.status === 'paused'));
const unlocked = $derived(flagship ? studio.isEntitled(flagship.id) : false);
const price = nairaKobo(BOOK_PRICE_KOBO);
const commission = nairaKobo(REFERRAL_COMMISSION_KOBO);
const drafted = $derived(flagship ? flagship.chapters.filter((c) => c.content.trim()).length : 0);

const summary = $derived.by(() => {
	if (!studio.books.length) return 'Your studio is ready. Create your first book and the pipeline will take it from brief to a publishable e-book.';
	const drafting = studio.books.filter((b) => b.stage === 'drafting').length;
	const editing = studio.books.filter((b) => b.stage === 'editing' || b.stage === 'design').length;
	const parts = [
		drafting ? `${drafting} drafting` : '',
		editing ? `${editing} in editing` : '',
		awaiting.length ? `${awaiting.length} run${awaiting.length === 1 ? '' : 's'} awaiting your decision` : ''
	].filter(Boolean);
	if (parts.length) return `${studio.books.length} book${studio.books.length === 1 ? '' : 's'} in the studio · ${parts.join(' · ')}.`;
	const idle = studio.books.length === 1 ? 'it is' : 'they are';
	return `${studio.books.length} book${studio.books.length === 1 ? '' : 's'} in the studio and ${idle} waiting on your next move.`;
});

const stats = $derived([
	{ label: 'Books in production', value: String(active.length), note: `${studio.books.length} total in library`, icon: 'book' },
	{ label: 'Words under management', value: studio.totalWords.toLocaleString(), note: flagship ? `${drafted}/${flagship.chapters.length} chapters drafted in ${flagship.title}` : 'No manuscript yet', icon: 'feather' },
	{ label: 'Agent runs', value: String(studio.runs.length), note: `${live.length} live · ${awaiting.length} awaiting review`, icon: 'studio' },
	{ label: 'Avg. quality', value: String(Math.round(studio.books.reduce((s, b) => s + b.quality, 0) / Math.max(1, studio.books.length))), note: 'Canon + editorial score', icon: 'target' }
]);

const recent = $derived(studio.books.slice(0, 3));
// The four specialists that touch every manuscript, with status derived from
// the runs that actually reference their pipeline kind.
const specialists = $derived.by(() =>
	SPECIALISTS.filter((s) => ['writer', 'continuity', 'research', 'designer'].includes(s.id)).map((agent) => {
		const run = studio.runs.find((r) => r.kind === agent.kind);
		return {
			name: agent.name,
			model: agent.model,
			state: run?.status === 'running' ? 'running' : run?.status === 'complete' ? 'done' : 'idle',
			note: run ? `${run.bookTitle} · ${run.status}` : 'Ready'
		};
	})
);

const stageIndex = (stage: string) => STAGES.findIndex((s) => s.key === stage);
</script>

<svelte:head><title>Overview — Scriptora</title></svelte:head>

<div class="fade-in">
	<PageHeader
		eyebrow={`${new Date().toLocaleDateString('en-NG', { weekday: 'long', month: 'long', day: 'numeric' })} · ${studio.state.workspace.name}`}
		title="{greeting}, {firstName}."
		description={summary}
	>
		<button class="btn btn-secondary" onclick={() => goto('/app/studio')}><Icon name="studio" size={14} /> Agent Studio</button>
		<button class="btn btn-primary" onclick={() => goto('/app/library?new=1')}><Icon name="plus" size={14} /> New book</button>
	</PageHeader>

	<!-- stat row -->
	<div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
		{#each stats as s}
			<div class="card card-hover p-4">
				<div class="flex items-start justify-between">
					<span class="flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-white/[0.03] text-gold"><Icon name={s.icon} size={15} /></span>
					<Icon name="arrow-right" size={13} class="text-faint" />
				</div>
				<p class="mt-4 font-display text-[1.62rem] leading-none text-ink">{s.value}</p>
				<p class="mt-1.5 text-[0.86rem] text-muted">{s.label}</p>
				<p class="mt-0.5 truncate text-[0.82rem] text-faint">{s.note}</p>
			</div>
		{/each}
	</div>

	<div class="mt-5 grid gap-5 xl:grid-cols-[1.45fr_.85fr]">
		{#if flagship}
			<div class="card relative overflow-hidden">
				<div class="pointer-events-none absolute right-0 top-0 h-[240px] w-[300px] rounded-full bg-gold/[0.05] blur-[80px]"></div>
				<div class="relative p-5 sm:p-6">
					<div class="flex items-center justify-between gap-2">
						<p class="eyebrow">Continue where you left off</p>
						<span class="chip chip-gold capitalize">{flagship.stage}</span>
					</div>
					<div class="mt-5 flex flex-col gap-6 sm:flex-row">
						<div class="mx-auto shrink-0 sm:mx-0"><BookCover book={flagship} size="md" width={168} class="shadow-2xl" /></div>
						<div class="min-w-0 flex-1">
							<h2 class="font-display text-[1.5rem] leading-tight text-ink sm:text-[1.62rem]">{flagship.title}</h2>
							<p class="mt-1 line-clamp-2 text-[0.88rem] text-faint">{flagship.subtitle || flagship.genre}</p>
							<div class="mt-4 grid grid-cols-3 gap-3">
								<div>
									<p class="text-[0.78rem] uppercase tracking-[0.12em] text-faint">Draft</p>
									<p class="mono mt-1 text-[0.94rem] text-ink">{flagship.wordCount.toLocaleString()}<span class="text-faint"> / {flagship.targetWords.toLocaleString()}</span></p>
								</div>
								<div>
									<p class="text-[0.78rem] uppercase tracking-[0.12em] text-faint">Chapters</p>
									<p class="mono mt-1 text-[0.94rem] text-ink">{drafted}<span class="text-faint"> / {flagship.chapters.length}</span></p>
								</div>
								<div>
									<p class="text-[0.78rem] uppercase tracking-[0.12em] text-faint">Quality</p>
									<p class="mono mt-1 text-[0.94rem] text-teal">{flagship.quality}<span class="text-faint"> / 100</span></p>
								</div>
							</div>
							<div class="mt-4"><Progress value={flagship.progress} showLabel /></div>
							<div class="mt-4 flex items-start gap-2 rounded-lg border px-3 py-2.5 {unlocked ? 'border-teal/20 bg-teal/[0.06]' : 'border-gold/20 bg-gold/[0.06]'}">
								<Icon name={unlocked ? 'check-circle' : 'lock'} size={14} class="mt-0.5 shrink-0 {unlocked ? 'text-teal' : 'text-gold'}" />
								<p class="text-[0.84rem] leading-snug {unlocked ? 'text-teal/90' : 'text-gold/90'}">
									{#if unlocked}Unlocked — the full manuscript and every download format {price} bought are available.
									{:else}The first 3 pages are free. Unlock the full e-book for {price} from your E-WIN wallet.{/if}
								</p>
							</div>
							<div class="mt-4 flex flex-wrap gap-2">
								<button class="btn btn-primary" onclick={() => goto(`/app/books/${flagship.id}`)}>Open book <Icon name="arrow-right" size={14} /></button>
								<button class="btn btn-secondary" onclick={() => goto(`/app/books/${flagship.id}/read`)}><Icon name="book-open" size={14} /> Read</button>
							</div>
						</div>
					</div>

					<div class="mt-7 border-t border-line pt-5">
						<div class="flex flex-wrap items-center justify-between gap-2">
							<p class="text-[0.82rem] uppercase tracking-[0.12em] text-faint">Production stage</p>
							<p class="text-[0.82rem] text-muted">{STAGES.find((s) => s.key === flagship.stage)?.hint}</p>
						</div>
						<div class="mt-3 flex items-center overflow-x-auto pb-1">
							{#each STAGES as s, i}
								{@const done = i < stageIndex(flagship.stage)}
								{@const current = i === stageIndex(flagship.stage)}
								<div class="flex flex-1 items-center last:flex-none">
									<div class="flex flex-col items-center gap-1.5">
										<span class="flex h-6 w-6 items-center justify-center rounded-full border text-[0.78rem] {done ? 'border-teal/40 bg-teal/15 text-teal' : current ? 'border-gold/60 bg-gold/15 text-gold' : 'border-line text-faint'}">
											{#if done}<Icon name="check" size={10} />{:else}{i + 1}{/if}
										</span>
										<span class="hidden whitespace-nowrap text-[0.75rem] uppercase tracking-[0.08em] {current ? 'text-gold' : done ? 'text-muted' : 'text-faint'} sm:block">{s.label}</span>
									</div>
									{#if i < STAGES.length - 1}<span class="mx-1 mb-4 h-px flex-1 {done ? 'bg-teal/35' : 'bg-line'}"></span>{/if}
								</div>
							{/each}
						</div>
					</div>
				</div>
			</div>
		{:else}
			<div class="card relative overflow-hidden p-6 sm:p-8">
				<div class="pointer-events-none absolute -right-16 -top-16 h-[260px] w-[260px] rounded-full bg-gold/[0.08] blur-[80px]"></div>
				<div class="relative">
					<span class="flex h-11 w-11 items-center justify-center rounded-xl border border-gold/25 bg-gold/10 text-gold"><Icon name="feather" size={20} /></span>
					<h2 class="mt-4 font-display text-[1.62rem] leading-tight text-ink">Your studio is empty — in the best way.</h2>
					<p class="mt-2 max-w-[52ch] text-[0.9rem] leading-relaxed text-muted">Bring a brief. The pipeline builds the blueprint, drafts every chapter, audits continuity and designs the cover. You only pay when you unlock the finished book.</p>
					<div class="mt-5 grid gap-2 sm:grid-cols-3">
						{#each [['1', 'Brief', 'Title, audience, angle'], ['2', 'Draft', 'Agents write the manuscript'], ['3', 'Unlock', `${price} · full e-book`]] as [n, label, note]}
							<div class="rounded-lg border border-line bg-white/[0.02] p-3">
								<span class="mono text-[0.78rem] text-gold">{n}</span>
								<p class="mt-1 text-[0.88rem] text-ink">{label}</p>
								<p class="text-[0.8rem] text-faint">{note}</p>
							</div>
						{/each}
					</div>
					<button class="btn btn-primary mt-5" onclick={() => goto('/app/library?new=1')}><Icon name="plus" size={14} /> Create your first book</button>
				</div>
			</div>
		{/if}

		<div class="min-w-0 space-y-5">
			<div class="card">
				<div class="flex items-center justify-between border-b border-line px-4 py-3">
					<h3 class="text-[0.9rem] font-semibold text-ink">Studio queue</h3>
					<button class="text-[0.84rem] text-gold hover:underline" onclick={() => goto('/app/studio')}>View all</button>
				</div>
				{#if studio.runs.length}
					{#each studio.runs.slice(0, 3) as run}
						<button class="flex w-full gap-3 border-b border-line px-4 py-3 text-left last:border-0 hover:bg-white/[0.02]" onclick={() => goto('/app/studio')}>
							<span class="relative mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md {run.status === 'complete' ? 'bg-teal/10 text-teal' : run.status === 'paused' ? 'bg-warning/10 text-warning' : 'bg-gold/10 text-gold'}">
								<Icon name={run.status === 'complete' ? 'check-circle' : run.status === 'paused' ? 'pause' : 'loader'} size={13} class={run.status === 'running' ? 'animate-spin' : ''} />
							</span>
							<span class="min-w-0 flex-1">
								<span class="block truncate text-[0.88rem] text-ink">{run.pipeline}</span>
								<span class="mt-0.5 block truncate text-[0.82rem] text-faint">{run.bookTitle}</span>
								{#if run.status === 'running'}<Progress value={run.progress} height={3} class="mt-2" />{/if}
							</span>
							<span class="shrink-0 text-[0.8rem] capitalize {run.status === 'paused' ? 'text-warning' : run.status === 'complete' ? 'text-teal' : 'text-gold'}">{run.status}</span>
						</button>
					{/each}
				{:else}
					<div class="px-4 py-7 text-center">
						<p class="text-[0.86rem] text-muted">No agent runs yet.</p>
						<button class="btn btn-secondary btn-sm mt-3" onclick={() => goto('/app/studio')}>Open Agent Studio</button>
					</div>
				{/if}
			</div>

			<div class="card">
				<div class="flex items-center justify-between border-b border-line px-4 py-3">
					<h3 class="text-[0.9rem] font-semibold text-ink">Recent activity</h3>
					<span class="text-[0.82rem] text-faint">Live</span>
				</div>
				{#if studio.activity.length}
					<div class="px-4 py-2">
						{#each studio.activity.slice(0, 5) as item}
							<div class="flex gap-3 py-2.5">
								<span class="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-gold/60"></span>
								<div class="min-w-0">
									<p class="truncate text-[0.88rem] text-ink">{item.title}</p>
									<p class="mt-0.5 line-clamp-2 text-[0.82rem] leading-relaxed text-faint">{item.detail}</p>
								</div>
							</div>
						{/each}
					</div>
				{:else}
					<p class="px-4 py-7 text-center text-[0.84rem] text-faint">Activity appears here as your agents work.</p>
				{/if}
			</div>

			<div class="card p-4">
				<div class="flex items-center justify-between">
					<h3 class="text-[0.9rem] font-semibold text-ink">Your E-WIN network</h3>
					<button class="text-[0.84rem] text-gold hover:underline" onclick={() => goto('/app/settings')}>Manage</button>
				</div>
				<div class="mt-3 flex items-center gap-3">
					<Avatar name={studio.user?.name} initials={studio.user?.initials} hue={studio.user?.avatarHue} size={34} />
					<div class="min-w-0 flex-1">
						<p class="truncate text-[0.88rem] text-ink">{studio.user?.name}</p>
						<p class="mono truncate text-[0.8rem] text-faint">{studio.referral.ewinUserId || studio.session?.workspaceKey || 'Local workspace'}</p>
					</div>
					<span class="chip chip-gold">{studio.referral.code || 'no code'}</span>
				</div>
				<div class="mt-3 grid grid-cols-2 gap-2 text-center">
					<div class="rounded-lg border border-line bg-white/[0.02] px-2 py-2">
						<p class="font-display text-[1rem] text-ink">{studio.referral.downline.length}</p>
						<p class="text-[0.78rem] text-faint">Downline</p>
					</div>
					<div class="rounded-lg border border-line bg-white/[0.02] px-2 py-2">
						<p class="font-display text-[1rem] text-gold">{nairaKobo(studio.referral.earnedKobo)}</p>
						<p class="text-[0.78rem] text-faint">Earned · 25%</p>
					</div>
				</div>
				<p class="mt-2.5 text-[0.8rem] leading-relaxed text-faint">Every {price} book your downline unlocks credits {commission} to your central wallet — automatically.</p>
			</div>
		</div>
	</div>

	<div class="mt-8">
		<div class="mb-3 flex items-center justify-between">
			<h2 class="font-display text-[1.25rem] text-ink">In production</h2>
			<button class="text-[0.86rem] text-gold hover:underline" onclick={() => goto('/app/library')}>Open library</button>
		</div>
		<div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
			{#each recent as book}
				<button class="card card-hover flex gap-4 p-4 text-left" onclick={() => goto(`/app/books/${book.id}`)}>
					<div class="w-[62px] shrink-0"><BookCover book={book} size="xs" width={62} /></div>
					<div class="min-w-0 flex-1">
						<div class="flex items-start justify-between gap-2">
							<h3 class="line-clamp-2 font-display text-[0.96rem] leading-snug text-ink">{book.title}</h3>
							<Icon name="chevron-right" size={14} class="mt-1 shrink-0 text-faint" />
						</div>
						<p class="mt-0.5 truncate text-[0.82rem] text-faint">{book.genre}</p>
						<div class="mt-3"><Progress value={book.progress} height={4} showLabel /></div>
						<div class="mt-2 flex items-center gap-3 text-[0.8rem] text-faint">
							<span class="mono">{book.wordCount.toLocaleString()}w</span><span>·</span><span class="capitalize">{book.stage}</span>
						</div>
					</div>
				</button>
			{/each}
			<button class="card card-hover flex min-h-[140px] flex-col items-center justify-center gap-2 border-dashed p-5 text-center" onclick={() => goto('/app/library?new=1')}>
				<span class="flex h-9 w-9 items-center justify-center rounded-full border border-line text-faint"><Icon name="plus" size={16} /></span>
				<span class="text-[0.9rem] text-muted">Start a new book</span>
				<span class="text-[0.82rem] text-faint">Brief → blueprint in one pass</span>
			</button>
		</div>
	</div>

	<div class="mt-8 grid gap-5 lg:grid-cols-[1fr_320px]">
		<div class="card p-5">
			<div class="flex items-center justify-between">
				<div>
					<h3 class="font-display text-[1.12rem] text-ink">Working specialists</h3>
					<p class="mt-0.5 text-[0.86rem] text-muted">Every agent reads the same locked canon.</p>
				</div>
				<button class="btn btn-secondary btn-sm" onclick={() => goto('/app/studio')}>Pipelines <Icon name="arrow-right" size={12} /></button>
			</div>
			<div class="mt-4 grid gap-2 sm:grid-cols-2">
				{#each specialists as agent}
					<div class="flex items-center gap-3 rounded-lg border border-line bg-white/[0.02] px-3 py-2.5">
						<span class="h-1.5 w-1.5 shrink-0 rounded-full {agent.state === 'running' ? 'bg-gold pulse-dot' : agent.state === 'done' ? 'bg-teal' : 'bg-faint'}"></span>
						<div class="min-w-0 flex-1">
							<p class="truncate text-[0.88rem] text-ink">{agent.name}</p>
							<p class="truncate text-[0.8rem] text-faint">{agent.note}</p>
						</div>
						<span class="mono hidden text-[0.75rem] text-faint sm:block">{agent.model}</span>
					</div>
				{/each}
			</div>
		</div>
		<div class="card flex items-center gap-5 p-5">
			<Donut value={flagship?.quality ?? 0} size={84} label="Quality" />
			<div class="min-w-0">
				<h3 class="text-[0.9rem] font-semibold text-ink">Editorial health</h3>
				{#if flagship}
					<p class="mt-1 text-[0.84rem] leading-relaxed text-muted">Voice integrity, continuity and pacing for {flagship.title}.</p>
					<div class="mt-2 space-y-1 text-[0.82rem]">
						<p class="flex justify-between gap-2"><span class="text-faint">Chapters</span><span class="text-ink">{drafted}/{flagship.chapters.length}</span></p>
						<p class="flex justify-between gap-2"><span class="text-faint">Words</span><span class="text-ink">{flagship.wordCount.toLocaleString()}</span></p>
						<p class="flex justify-between gap-2"><span class="text-faint">Status</span><span class={unlocked ? 'text-teal' : 'text-gold'}>{unlocked ? 'Unlocked' : 'Preview'}</span></p>
					</div>
				{:else}
					<p class="mt-1 text-[0.84rem] leading-relaxed text-muted">No manuscript analyzed yet. Quality scoring starts with your first draft.</p>
				{/if}
			</div>
		</div>
	</div>
</div>