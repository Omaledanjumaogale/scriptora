<script lang="ts">
import { onMount } from 'svelte';
import Icon from '$lib/components/Icon.svelte';
import { SITE } from '$lib/config';
import { naira } from '$lib/money';
import { SPECIALISTS } from '$lib/roster';

type Overview = {
	workspaces: number;
	books: number;
	words: number;
	runs: number;
	liveRuns: number;
	revenue: number;
	stateBytes: number;
	booksList: Array<Record<string, unknown>>;
	members: Array<Record<string, unknown>>;
	recent: Array<Record<string, unknown>>;
	at: string;
};

type ModelEntry = { id: string; label: string; kind: string; enabled: boolean; priority: number; model: string; nairaPer1kTokens: number };

type AdminData = {
	admin: { email: string };
	modelRegistry?: ModelEntry[];
	overview: Overview | null;
	error?: string;
	integrations: Record<string, boolean>;
	site: {
		origin: string;
		publicUrl: string;
		convexUrl: string;
		convexSiteUrl: string;
		ewinHub: string;
		ewinEcosystem: string;
		googleCallback: string;
		githubCallback: string;
	};
	at: string;
};

let phase = $state<'loading' | 'login' | 'ready'>('loading');
let email = $state('Omaledanjumaogale@gmail.com');
let password = $state('');
let busy = $state(false);
let error = $state('');
let notice = $state('');
let data = $state<AdminData | null>(null);
let tab = $state<'workspaces' | 'users' | 'books' | 'analytics' | 'agents' | 'gurubot' | 'endpoints'>('workspaces');
let gurubot = $state<{ configured: boolean; baseUrl: string } | null>(null);
let gurubotPrompt = $state('');
let gurubotReply = $state('');
let gurubotBusy = $state(false);
let decisions = $state<Array<{ id: string; title: string }>>([]);

// Agent fleet — the shared operator roster (src/lib/roster.ts). Status is
// derived live from the control plane; nothing about the fleet is invented.
const roster = SPECIALISTS;

/** Live fleet state from the control plane: only evidence, never invented activity. */
const agents = $derived.by(() => {
	const runs = (data?.overview?.recent ?? []) as Array<Record<string, unknown>>;
	const live = runs.filter((r) => String(r.status ?? '') === 'running').length;
	return roster.map((agent) => {
		const enabled = data?.modelRegistry?.find((m) => m.model === agent.model)?.enabled;
		return {
			...agent,
			status: live > 0 && agent.id === 'writer' ? 'running' : enabled === false ? 'standby' : 'ready',
			recent: enabled === false ? 'Provider key not configured' : live > 0 && agent.id === 'writer' ? `${live} live run${live === 1 ? '' : 's'}` : 'Idle — bound to routing'
		};
	});
});

const analyticsBooks = $derived((data?.overview?.booksList ?? []) as Array<Record<string, unknown>>);
const analyticsMaxWords = $derived(Math.max(1, ...analyticsBooks.map((b) => Number(b.wordCount ?? 0))));
const analyticsR2 = $derived((data?.overview?.members ?? []).filter((m: Record<string, unknown>) => m.storage === 'r2').length);
const agentMatrix = [
	['Concept', 'canon', 'concept', '—', '—', 'Blueprint gate'],
	['Outliner', 'canon', 'outline', '—', '—', 'Blueprint gate'],
	['Character / World', 'canon', 'bible', '—', '—', 'Canon lock'],
	['Chapter Writer', 'canon', 'chapters', 'suggestions', '—', 'Editorial gate'],
	['Editor', 'chapters', 'suggestions', 'chapters', '—', 'Chapter approval'],
	['Continuity', 'all', 'findings', '—', '—', 'Human decision'],
	['Cover Designer', 'concept', 'cover', '—', '—', 'Owner selection'],
	['Production', 'all', 'exports', '—', 'export', 'Publication release']
];

const integrationMeta: Record<string, { label: string; detail: string }> = {
	convex: { label: 'Convex', detail: 'Live studio state + HTTP actions' },
	agnes: { label: 'AGNES AI', detail: 'agnes-3.0-flash chapter generation' },
	resend: { label: 'Resend', detail: 'Transactional email delivery' },
	google: { label: 'Google OAuth', detail: 'Workspace sign-in' },
	github: { label: 'GitHub OAuth', detail: 'Developer sign-in' },
	r2: { label: 'R2 assets', detail: 'Covers, exports, manuscripts' },
	ewin: { label: 'E-WIN hub', detail: 'Ecosystem registration + SSO links' },
	wallet: { label: 'Central wallet', detail: 'E-WIN payg bridge · heartbeat' },
	gurubot: { label: 'GuruBot', detail: 'E-WIN Agentic Workspace OS console' },
	workersAi: { label: 'Cloudflare API', detail: 'Pages + R2 management token' }
};

const str = (value: unknown) => (value === null || value === undefined ? '—' : String(value));
const num = (value: unknown) => (typeof value === 'number' ? value.toLocaleString() : '0');
const money = (value: unknown) => naira(Number(value ?? 0));
const kb = (value: unknown) => {
	const n = Number(value ?? 0);
	return n > 1_048_576 ? `${(n / 1_048_576).toFixed(1)} MB` : `${Math.round(n / 1024)} KB`;
};
const when = (value: unknown) => {
	if (!value) return '—';
	const date = new Date(String(value));
	return Number.isNaN(date.valueOf())
		? String(value)
		: date.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
};

let directoryUsers = $state<Array<{ email: string; name: string; role: string; provider: string; referredBy?: string | null; createdAt: string; lastSeenAt?: string | null }>>([]);
let directoryError = $state('');

$effect(() => {
	if (tab === 'gurubot') void loadGurubot();
	if (tab === 'users') void loadUsers();
});

async function loadUsers() {
	if (directoryUsers.length) return;
	try {
		const res = await fetch('/api/admin/users', { credentials: 'same-origin' });
		const body = (await res.json()) as { users?: typeof directoryUsers; error?: string };
		if (!res.ok) throw new Error(body.error ?? 'Directory unavailable');
		directoryUsers = body.users ?? [];
		directoryError = '';
	} catch (err) {
		directoryError = err instanceof Error ? err.message : 'Directory unavailable';
	}
}

async function loadGurubot() {
	if (!gurubot) {
		try {
			const res = await fetch('/api/admin/gurubot', { credentials: 'same-origin' });
			if (res.ok) gurubot = (await res.json()) as { configured: boolean; baseUrl: string };
		} catch {
			gurubot = { configured: false, baseUrl: SITE.guruBot };
		}
	}
}

async function sendGurubot() {
	if (!gurubotPrompt.trim()) return;
	gurubotBusy = true;
	try {
		const res = await fetch('/api/admin/gurubot', {
			method: 'POST',
			credentials: 'same-origin',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ action: 'message', message: gurubotPrompt.trim() })
		});
		const payload = (await res.json()) as { data?: Record<string, unknown>; error?: string };
		const data = payload.data ?? {};
		gurubotReply = String(data.reply ?? data.message ?? data.error ?? JSON.stringify(data, null, 2));
		const list = (data.decisions ?? data.pending ?? []) as Array<{ id?: string; title?: string }>;
		decisions = Array.isArray(list)
			? list.filter((d) => d && d.id).map((d) => ({ id: String(d.id), title: String(d.title ?? 'Approval pending') }))
			: [];
		gurubotPrompt = '';
	} catch (error) {
		gurubotReply = error instanceof Error ? error.message : 'GuruBot relay failed';
	} finally {
		gurubotBusy = false;
	}
}

async function decideGurubot(id: string, decision: 'approve' | 'reject') {
	decisions = decisions.filter((d) => d.id !== id);
	await fetch('/api/admin/gurubot', {
		method: 'POST',
		credentials: 'same-origin',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ action: 'decide', id, decision })
	});
}

async function load() {
	phase = 'loading';
	try {
		const res = await fetch('/api/admin/data', { credentials: 'same-origin' });
		if (res.status === 401) {
			phase = 'login';
			return;
		}
		data = (await res.json()) as AdminData;
		phase = 'ready';
		if (data.error) error = data.error;
	} catch {
		phase = 'login';
		error = 'Unable to reach the admin endpoint.';
	}
}

async function signIn() {
	if (!email.includes('@') || !password) {
		error = 'Enter the super-admin email and password.';
		return;
	}
	busy = true;
	error = '';
	try {
		const res = await fetch('/api/admin/login', {
			method: 'POST',
			credentials: 'same-origin',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ email, password })
		});
		const body = (await res.json()) as { error?: string };
		if (!res.ok) throw new Error(body.error ?? 'Sign-in failed');
		password = '';
		await load();
	} catch (err) {
		error = err instanceof Error ? err.message : 'Sign-in failed';
	} finally {
		busy = false;
	}
}

async function signOut() {
	await fetch('/api/admin/logout', { method: 'POST', credentials: 'same-origin' });
	data = null;
	phase = 'login';
}

async function testEmail() {
	busy = true;
	notice = '';
	error = '';
	try {
		const res = await fetch('/api/admin/email-test', { method: 'POST', credentials: 'same-origin' });
		const body = (await res.json()) as { error?: string };
		if (!res.ok) throw new Error(body.error ?? 'Email failed');
		notice = 'Deliverability test accepted by Resend.';
	} catch (err) {
		error = err instanceof Error ? err.message : 'Email failed';
	} finally {
		busy = false;
	}
}

async function heartbeat() {
	busy = true;
	notice = '';
	error = '';
	try {
		const res = await fetch('/api/admin/heartbeat', { method: 'POST', credentials: 'same-origin' });
		const body = (await res.json()) as { ok?: boolean; error?: string; hint?: string; configured?: boolean };
		if (body.ok) notice = 'Wallet heartbeat accepted by the E-WIN hub.';
		else if (body.configured === false) notice = body.hint ?? 'Central wallet not configured yet.';
		else throw new Error(body.error ?? 'Heartbeat failed');
	} catch (err) {
		error = err instanceof Error ? err.message : 'Heartbeat failed';
	} finally {
		busy = false;
	}
}

async function copy(value: string) {
	try {
		await navigator.clipboard.writeText(value);
		notice = 'Copied to clipboard.';
	} catch {
		error = 'Clipboard unavailable in this browser.';
	}
}

onMount(load);
</script>

<svelte:head>
	<title>Super admin — Scriptora</title>
	<meta name="robots" content="noindex, nofollow" />
</svelte:head>

<div class="min-h-screen bg-canvas text-ink">
	<div class="pointer-events-none fixed inset-0 overflow-hidden">
		<div class="absolute -left-40 top-0 h-[420px] w-[420px] rounded-full bg-gold/[0.05] blur-[110px]"></div>
		<div class="absolute right-0 top-1/4 h-[500px] w-[500px] rounded-full bg-teal/[0.035] blur-[130px]"></div>
	</div>

	<header class="relative z-10 flex h-[64px] min-w-0 items-center gap-2 border-b border-line bg-canvas/80 px-4 backdrop-blur-xl sm:gap-3 sm:px-8">
		<a href="/" class="flex items-center gap-2.5">
			<span class="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-gold to-gold-deep text-[#201607]">
				<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 3h11a3 3 0 0 1 3 3v15H8a3 3 0 0 1-3-3z"/><path d="M9 8h6M9 12h6M9 16h3"/></svg>
			</span>
			<span class="font-display text-[1.18rem]">Scriptora</span>
		</a>
		<span class="chip chip-gold hidden !px-2 !py-0.5 !text-[0.78rem] sm:inline-flex">SUPER ADMIN</span>
		<div class="ml-auto flex items-center gap-2">
			<!-- Symmetric switch: the same control exists inside the workspace header. -->
			<div class="flex items-center rounded-xl border border-line bg-white/[0.03] p-0.5" role="group" aria-label="Switch console">
				<a class="flex items-center gap-1.5 rounded-[10px] px-2.5 py-1.5 text-[0.82rem] font-medium text-muted transition hover:text-ink sm:px-3" href="/app">
					<Icon name="home" size={12} /><span class="hidden sm:inline">Workspace</span>
				</a>
				<span class="flex items-center gap-1.5 rounded-[10px] bg-gold px-2.5 py-1.5 text-[0.82rem] font-semibold text-[#201607] sm:px-3" aria-current="page">
					<Icon name="shield" size={12} /><span class="hidden sm:inline">Admin</span>
				</span>
			</div>
			<a class="btn btn-ghost btn-sm hidden lg:inline-flex" href={SITE.ewinHub} target="_blank" rel="noreferrer">
				<Icon name="arrow-up-right" size={13} /> E-WIN hub
			</a>
			{#if phase === 'ready'}
				<button class="btn btn-ghost btn-sm" onclick={load} aria-label="Refresh admin data">
					<Icon name="refresh" size={13} /><span class="hidden sm:inline">Refresh</span>
				</button>
				<button class="btn btn-secondary btn-sm" onclick={signOut} aria-label="Sign out">
					<Icon name="logout" size={13} /><span class="hidden sm:inline">Sign out</span>
				</button>
			{/if}
		</div>
	</header>

	<main class="relative z-10 mx-auto max-w-[1240px] px-4 py-8 sm:px-6 lg:px-8">
		{#if phase === 'loading'}
			<div class="flex min-h-[60vh] items-center justify-center">
				<div class="flex items-center gap-3 text-[0.94rem] text-muted"><Icon name="loader" size={17} class="animate-spin" /> Checking admin session…</div>
			</div>
		{:else if phase === 'login'}
			<div class="mx-auto mt-10 max-w-[420px]">
				<p class="eyebrow">Operator access</p>
				<h1 class="mt-2 font-display text-[2.12rem] leading-tight">Super admin console.</h1>
				<p class="mt-2 text-[0.94rem] leading-relaxed text-muted">Live Convex workspaces, AGNES generation, email delivery and ecosystem wiring for <span class="text-ink">scriptora.ewinproject.org</span>.</p>

				<form class="card mt-7 space-y-4 p-5" onsubmit={(event) => { event.preventDefault(); void signIn(); }}>
					<div>
						<label class="label" for="admin-email">Super-admin email</label>
						<input id="admin-email" class="input" type="email" bind:value={email} autocomplete="username" />
					</div>
					<div>
						<label class="label" for="admin-password">Password</label>
						<input id="admin-password" class="input" type="password" bind:value={password} autocomplete="current-password" placeholder="••••••••••••" />
					</div>
					{#if error}<p class="text-[0.88rem] text-danger">{error}</p>{/if}
					<button class="btn btn-primary w-full" type="submit" disabled={busy}>
						{#if busy}<Icon name="loader" size={15} class="animate-spin" /> Verifying…{:else}Enter console <Icon name="arrow-right" size={15} />{/if}
					</button>
					<p class="text-[0.84rem] leading-relaxed text-faint">Session is signed with <span class="mono">ADMIN_SESSION_SECRET</span>, expires after 12 hours and never exposes provider keys to the browser.</p>
				</form>
				<a href="/" class="mt-5 inline-flex items-center gap-1.5 text-[0.88rem] text-faint hover:text-gold"><Icon name="arrow-left" size={13} /> Back to Scriptora</a>
			</div>
		{:else if data}
			<div class="flex flex-wrap items-end justify-between gap-4">
				<div>
					<p class="eyebrow">Operations · live</p>
					<h1 class="mt-1.5 font-display text-[2rem] leading-tight">Ecosystem control room</h1>
					<p class="mt-1.5 text-[0.92rem] text-muted">Signed in as {data.admin.email} · snapshot {when(data.at)}</p>
				</div>
				<div class="flex flex-wrap gap-2">
					<a class="btn btn-secondary btn-sm" href="/app"><Icon name="library" size={13} /> Open studio</a>
					<a class="btn btn-secondary btn-sm" href={SITE.ewinEcosystem} target="_blank" rel="noreferrer"><Icon name="arrow-up-right" size={13} /> Ecosystem</a>
					<button class="btn btn-secondary btn-sm" onclick={heartbeat} disabled={busy}><Icon name="pulse" size={13} /> Wallet heartbeat</button>
					<button class="btn btn-primary btn-sm" onclick={testEmail} disabled={busy}><Icon name="mail" size={13} /> Send test email</button>
				</div>
			</div>

			{#if error}<div class="mt-4 rounded-lg border border-danger/30 bg-danger/10 px-4 py-2.5 text-[0.9rem] text-danger">{error}</div>{/if}
			{#if notice}<div class="mt-4 rounded-lg border border-teal/30 bg-teal/10 px-4 py-2.5 text-[0.9rem] text-teal">{notice}</div>{/if}

			<div class="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
				{#each [
					['Workspaces', data.overview?.workspaces ?? 0, 'live keys'],
					['Books', data.overview?.books ?? 0, 'in catalogue'],
					['Words', data.overview?.words ?? 0, 'drafted'],
					['Runs', data.overview?.runs ?? 0, `${data.overview?.liveRuns ?? 0} live`],
					['Wallet revenue', money(data.overview?.revenue), '₦5,000 / e-book'],
					['State stored', kb(data.overview?.stateBytes), data.overview ? `${analyticsR2} ws on R2` : '']
				] as row}
					<div class="card p-4">
						<p class="text-[0.82rem] uppercase tracking-[0.12em] text-faint">{row[0]}</p>
						<p class="mt-1.5 font-display text-[1.5rem] leading-none text-ink">{typeof row[1] === 'number' ? num(row[1]) : row[1]}</p>
						<p class="mt-1 text-[0.82rem] text-faint">{row[2]}</p>
					</div>
				{/each}
			</div>

			<div class="mt-6 grid min-w-0 gap-4 lg:grid-cols-[1.35fr_.65fr]">
				<section class="card min-w-0 p-5">
					<div class="flex min-w-0 items-center justify-between gap-3">
						<div>
							<h2 class="font-display text-[1.18rem]">Integration matrix</h2>
							<p class="mt-0.5 text-[0.86rem] text-faint">Server-side presence, checked at request time.</p>
						</div>
						<span class="chip chip-teal !text-[0.78rem]">{Object.values(data.integrations).filter(Boolean).length}/{Object.keys(data.integrations).length} ready</span>
					</div>
					<div class="mt-4 grid min-w-0 gap-2 sm:grid-cols-2">
						{#each Object.entries(data.integrations) as [key, on]}
							<div class="flex min-w-0 items-center gap-3 rounded-lg border border-line bg-white/[0.02] px-3 py-2.5">
								<span class="flex h-6 w-6 items-center justify-center rounded-md {on ? 'bg-teal/15 text-teal' : 'bg-danger/10 text-danger'}">
									<Icon name={on ? 'check' : 'x'} size={12} />
								</span>
								<span class="min-w-0">
									<span class="block text-[0.9rem] font-medium text-ink">{integrationMeta[key]?.label ?? key}</span>
									<span class="block truncate text-[0.82rem] text-faint">{integrationMeta[key]?.detail ?? 'Configured server-side'}</span>
								</span>
								<span class="ml-auto text-[0.78rem] uppercase tracking-[0.1em] {on ? 'text-teal' : 'text-danger'}">{on ? 'Live' : 'Off'}</span>
							</div>
						{/each}
					</div>
				</section>

				<section class="card min-w-0 p-5">
					<h2 class="font-display text-[1.18rem]">Domain & routes</h2>
					<p class="mt-0.5 text-[0.86rem] text-faint">Public surface and OAuth callbacks.</p>
					<div class="mt-4 space-y-2.5">
						{#each [
							['Public studio', data.site.publicUrl],
							['Convex site', data.site.convexSiteUrl || 'not configured'],
							['Google callback', data.site.googleCallback],
							['GitHub callback', data.site.githubCallback],
							['E-WIN hub', data.site.ewinHub]
						] as row}
							<div class="rounded-lg border border-line bg-white/[0.02] px-3 py-2">
								<p class="text-[0.8rem] uppercase tracking-[0.1em] text-faint">{row[0]}</p>
								<div class="mt-0.5 flex items-center gap-2">
									<code class="min-w-0 flex-1 truncate text-[0.84rem] text-muted">{row[1]}</code>
									<button class="text-faint hover:text-gold" onclick={() => copy(row[1])} aria-label={`Copy ${row[0]}`}><Icon name="copy" size={12} /></button>
								</div>
							</div>
						{/each}
					</div>
				</section>
			</div>

			<section class="card mt-4 overflow-hidden">
				<div class="flex flex-wrap items-center gap-2 border-b border-line px-4 py-3">
					<h2 class="font-display text-[1.18rem]">Live data</h2>
					<div class="ml-auto flex max-w-full gap-1 overflow-x-auto rounded-lg border border-line p-0.5 scrollbar-none">
						{#each [['workspaces', 'Workspaces'], ['users', 'Users'], ['books', 'Books'], ['analytics', 'Analytics'], ['agents', 'Agents'], ['gurubot', 'GuruBot'], ['endpoints', 'Runtime']] as [id, label]}
							<button
								class="rounded-md px-2.5 py-1 text-[0.84rem] transition {tab === id ? 'bg-white/[0.07] text-ink' : 'text-faint hover:text-muted'}"
								onclick={() => (tab = id as typeof tab)}
							>{label}</button>
						{/each}
					</div>
				</div>

				{#if tab === 'users'}
					<div class="overflow-x-auto">
						<table class="w-full text-left text-[0.88rem]">
							<thead class="border-b border-line text-[0.8rem] uppercase tracking-[0.1em] text-faint">
								<tr><th class="px-4 py-2.5">Member</th><th class="px-4 py-2.5">Role</th><th class="px-4 py-2.5">Sign-in</th><th class="px-4 py-2.5">Referred by</th><th class="px-4 py-2.5">Joined</th><th class="px-4 py-2.5">Last seen</th></tr>
							</thead>
							<tbody class="divide-y divide-line">
								{#each directoryUsers as u}
									<tr>
										<td class="px-4 py-3"><span class="text-ink">{u.name}</span><br /><span class="text-[0.82rem] text-faint">{u.email}</span></td>
										<td class="px-4 py-3">
											{#if u.role === 'admin'}<span class="rounded bg-gold/15 px-1.5 py-0.5 text-[0.8rem] font-semibold text-gold">Super admin</span>{:else}<span class="rounded bg-white/[0.06] px-1.5 py-0.5 text-[0.8rem] text-muted">Subscribed</span>{/if}
										</td>
										<td class="px-4 py-3 text-muted">{u.provider}</td>
										<td class="px-4 py-3 text-muted">{u.referredBy ?? '—'}</td>
										<td class="px-4 py-3 text-muted">{when(u.createdAt)}</td>
										<td class="px-4 py-3 text-muted">{when(u.lastSeenAt)}</td>
									</tr>
								{/each}
							</tbody>
						</table>
						{#if !directoryUsers.length}
							<p class="px-4 py-6 text-center text-[0.9rem] text-faint">{directoryError || 'No accounts yet — new sign-ups appear here.'}</p>
						{/if}
					</div>
				{:else if tab === 'workspaces'}
					<div class="overflow-x-auto">
						<table class="w-full text-left text-[0.88rem]">
							<thead class="border-b border-line text-[0.8rem] uppercase tracking-[0.1em] text-faint">
								<tr>
									<th class="px-4 py-2.5 font-medium">Workspace</th>
									<th class="px-4 py-2.5 font-medium">Owner</th>
									<th class="px-4 py-2.5 font-medium">Books</th>
									<th class="px-4 py-2.5 font-medium">Updated</th>
									<th class="px-4 py-2.5 font-medium">Key</th>
								</tr>
							</thead>
							<tbody>
								{#each data.overview?.members ?? [] as member}
									<tr class="border-b border-line/70 last:border-0 hover:bg-white/[0.02]">
										<td class="px-4 py-3 text-ink">{str(member.workspace)}</td>
										<td class="px-4 py-3"><span class="text-ink">{str(member.name)}</span><br /><span class="text-[0.82rem] text-faint">{str(member.email)}</span></td>
										<td class="px-4 py-3 mono text-muted">{num(member.books)}</td>
										<td class="px-4 py-3 text-faint">{when(member.updatedAt)}</td>
										<td class="px-4 py-3"><code class="rounded bg-white/[0.04] px-1.5 py-0.5 text-[0.82rem] text-faint">{str(member.workspaceKey)}</code></td>
									</tr>
								{:else}
									<tr><td colspan="5" class="px-4 py-8 text-center text-[0.9rem] text-faint">No live workspaces yet. Sign in through Google or GitHub to create the first one.</td></tr>
								{/each}
							</tbody>
						</table>
					</div>
				{:else if tab === 'books'}
					<div class="overflow-x-auto">
						<table class="w-full text-left text-[0.88rem]">
							<thead class="border-b border-line text-[0.8rem] uppercase tracking-[0.1em] text-faint">
								<tr>
									<th class="px-4 py-2.5 font-medium">Title</th>
									<th class="px-4 py-2.5 font-medium">Author</th>
									<th class="px-4 py-2.5 font-medium">Stage</th>
									<th class="px-4 py-2.5 font-medium">Words</th>
									<th class="px-4 py-2.5 font-medium">Quality</th>
								</tr>
							</thead>
							<tbody>
								{#each data.overview?.booksList ?? [] as book}
									<tr class="border-b border-line/70 last:border-0 hover:bg-white/[0.02]">
										<td class="px-4 py-3 text-ink">{str(book.title)}</td>
										<td class="px-4 py-3 text-muted">{str(book.author)}</td>
										<td class="px-4 py-3"><span class="chip !px-1.5 !py-0.5 !text-[0.78rem]">{str(book.stage)}</span></td>
										<td class="px-4 py-3 mono text-muted">{num(book.wordCount)}</td>
										<td class="px-4 py-3 text-gold">{str(book.quality)}</td>
									</tr>
								{:else}
									<tr><td colspan="5" class="px-4 py-8 text-center text-[0.9rem] text-faint">No books in live workspaces yet.</td></tr>
								{/each}
							</tbody>
						</table>
					</div>
				{:else if tab === 'analytics'}
						<div class="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
							{#each [
								['Catalogue words', num(data.overview?.words), 'across all workspaces'],
								['Wallet revenue', money(data.overview?.revenue), '₦5,000 per e-book'],
								['Books', num(data.overview?.books), 'in catalogues'],
								['State stored', kb(data.overview?.stateBytes), 'R2 + legacy inline']
							] as row}
								<div class="rounded-lg border border-line bg-white/[0.02] p-3">
									<p class="text-[0.78rem] uppercase tracking-[0.1em] text-faint">{row[0]}</p>
									<p class="mt-1 font-display text-[1.25rem] text-ink">{row[1]}</p>
									<p class="text-[0.78rem] text-faint">{row[2]}</p>
								</div>
							{/each}
						</div>
						<div class="border-t border-line p-4">
							<p class="text-[0.82rem] uppercase tracking-[0.1em] text-faint">Words by title</p>
							<div class="mt-3 space-y-2.5">
								{#each analyticsBooks.slice(0, 12) as b}
									<div>
										<div class="flex items-center justify-between text-[0.82rem]">
											<span class="truncate text-muted">{str(b.title)}</span>
											<span class="mono shrink-0 text-ink">{num(b.wordCount)} words</span>
										</div>
										<div class="mt-1 h-2 overflow-hidden rounded-full bg-white/[0.05]">
											<div class="h-full rounded-full bg-gradient-to-r from-gold-deep to-gold" style="width:{Math.max(2, (Number(b.wordCount ?? 0) / analyticsMaxWords) * 100)}%"></div>
										</div>
									</div>
								{:else}
									<p class="py-4 text-center text-[0.86rem] text-faint">No live books yet.</p>
								{/each}
							</div>
						</div>
						<div class="grid gap-3 border-t border-line p-4 sm:grid-cols-2">
							<div class="rounded-lg border border-line bg-white/[0.02] p-3">
								<p class="text-[0.78rem] uppercase tracking-[0.1em] text-faint">Storage mix</p>
								<div class="mt-2 space-y-1.5">
									{#each [['On R2 (bulk payload)', analyticsR2], ['Inline (legacy)', (data.overview?.members ?? []).length - analyticsR2]] as [label, n]}
										<div class="flex justify-between text-[0.82rem]"><span class="text-muted">{label}</span><span class="mono text-ink">{num(n)}</span></div>
									{/each}
								</div>
							</div>
							<div class="rounded-lg border border-line bg-white/[0.02] p-3">
								<p class="text-[0.78rem] uppercase tracking-[0.1em] text-faint">Run totals</p>
								<div class="mt-2 space-y-1.5">
									<div class="flex justify-between text-[0.82rem]"><span class="text-muted">Pipeline runs</span><span class="mono text-ink">{num(data.overview?.runs)}</span></div>
									<div class="flex justify-between text-[0.82rem]"><span class="text-muted">Live AGNES runs</span><span class="mono text-ink">{num(data.overview?.liveRuns)}</span></div>
									<div class="flex justify-between text-[0.82rem]"><span class="text-muted">Workspaces</span><span class="mono text-ink">{num(data.overview?.workspaces)}</span></div>
								</div>
							</div>
						</div>
				{:else if tab === 'agents'}
					<div class="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-3">
						{#each agents as agent}
							<div class="rounded-lg border border-line bg-white/[0.02] p-3">
								<div class="flex items-start justify-between">
									<span class="flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-white/[0.03] text-gold"><Icon name={agent.icon} size={15} /></span>
									<span class="flex items-center gap-1.5 text-[0.78rem] capitalize {agent.status === 'running' ? 'text-gold' : agent.status === 'paused' ? 'text-warning' : 'text-teal'}">
										<span class="h-1.5 w-1.5 rounded-full {agent.status === 'running' ? 'bg-gold pulse-dot' : agent.status === 'paused' ? 'bg-warning' : 'bg-teal'}"></span>{agent.status}
									</span>
								</div>
								<h3 class="mt-2.5 text-[0.9rem] font-semibold text-ink">{agent.name}</h3>
								<p class="mt-1 text-[0.82rem] leading-relaxed text-muted">{agent.role}</p>
								<div class="mt-2 flex items-center justify-between border-t border-line pt-2">
									<span class="mono text-[0.75rem] text-faint">{agent.model}</span>
									<span class="text-[0.78rem] text-faint">{agent.recent}</span>
								</div>
							</div>
						{/each}
					</div>
					<div class="border-t border-line p-4">
						<p class="text-[0.82rem] uppercase tracking-[0.1em] text-faint">Permission matrix · least privilege by default</p>
						<div class="mt-3 overflow-x-auto">
							<table class="w-full min-w-[560px] text-left text-[0.86rem]">
								<thead class="border-b border-line text-[0.78rem] uppercase tracking-[0.1em] text-faint">
									<tr><th class="py-2 pr-4 font-medium">Agent</th><th class="px-2 py-2 font-medium">Read</th><th class="px-2 py-2 font-medium">Draft</th><th class="px-2 py-2 font-medium">Write</th><th class="px-2 py-2 font-medium">Publish</th><th class="px-2 py-2 font-medium">Gate</th></tr>
								</thead>
								<tbody>
									{#each agentMatrix as row}
										<tr class="border-b border-line/70 last:border-0">
											<td class="py-2.5 pr-4 text-ink">{row[0]}</td>
											<td class="px-2 py-2.5"><span class="chip !px-1.5 !py-0 !text-[0.75rem]">{row[1]}</span></td>
											<td class="px-2 py-2.5"><span class="chip !px-1.5 !py-0 !text-[0.75rem]">{row[2]}</span></td>
											<td class="px-2 py-2.5"><span class="chip !px-1.5 !py-0 !text-[0.75rem] {row[3] === '—' ? '' : 'chip-teal'}">{row[3]}</span></td>
											<td class="px-2 py-2.5"><span class="chip !px-1.5 !py-0 !text-[0.75rem] {row[4] === '—' ? '' : 'chip-rose'}">{row[4]}</span></td>
											<td class="px-2 py-2.5 text-[0.78rem] text-faint">{row[5]}</td>
										</tr>
									{/each}
								</tbody>
							</table>
						</div>
					</div>
				{:else if tab === 'gurubot'}
					<div class="p-5">
						<div class="flex flex-wrap items-start justify-between gap-3">
							<div>
								<h3 class="font-display text-[1.12rem]">GuruBot · E-WIN Workspace OS</h3>
								<p class="mt-0.5 max-w-[64ch] text-[0.86rem] leading-relaxed text-faint">The ecosystem's agentic operating system. Messages here reach the same operator console your users hand off to, with the platform service credential — never a browser token.</p>
							</div>
							<span class="chip {gurubot?.configured ? 'chip-teal' : 'chip-gold'} !text-[0.78rem]">{gurubot?.configured ? 'configured' : 'token missing'}</span>
						</div>

						{#if gurubot && !gurubot.configured}
							<div class="mt-4 rounded-lg border border-warning/25 bg-warning/[0.06] px-4 py-3 text-[0.86rem] leading-relaxed text-warning/90">
								Set <span class="mono">GURUBOT_CONSOLE_TOKEN</span> (and optionally <span class="mono">GURUBOT_CONSOLE_URL</span>, default <span class="mono">{gurubot.baseUrl || SITE.guruBot}</span>) in the Pages environment. The relay is already wired; the console activates as soon as the token lands.
							</div>
						{/if}

						<div class="mt-4 grid gap-4 lg:grid-cols-2">
							<div>
								<label class="label" for="gb-msg">Message the workspace agent</label>
								<textarea id="gb-msg" class="input min-h-[96px] resize-y" placeholder="Summarise today's publishing queue, or ask for the next best action…" bind:value={gurubotPrompt}></textarea>
								<div class="mt-2 flex flex-wrap gap-2">
									<button class="btn btn-primary btn-sm" onclick={sendGurubot} disabled={gurubotBusy || !gurubotPrompt.trim()}>
										{#if gurubotBusy}<Icon name="loader" size={12} class="animate-spin" /> Sending…{:else}<Icon name="send" size={12} /> Send to GuruBot{/if}
									</button>
									<a class="btn btn-secondary btn-sm" href={SITE.guruBot} target="_blank" rel="noreferrer"><Icon name="arrow-up-right" size={12} /> Open console</a>
								</div>
								<p class="mt-2 text-[0.8rem] leading-relaxed text-faint">Relay endpoint <span class="mono">{gurubot?.baseUrl ?? SITE.guruBot}/api/agent-console</span> · actions <span class="mono">message</span>, <span class="mono">decide</span>.</p>
							</div>
							<div class="min-w-0 rounded-lg border border-line bg-canvas/50 p-3">
								<p class="text-[0.78rem] uppercase tracking-[0.12em] text-faint">Agent reply</p>
								<pre class="mt-1.5 max-h-[220px] overflow-auto whitespace-pre-wrap break-words text-[0.84rem] leading-relaxed text-muted">{gurubotReply || 'No messages yet. Send a prompt to open the thread.'}</pre>
							</div>
						</div>

						{#if decisions.length}
							<div class="mt-4 rounded-lg border border-gold/25 bg-gold/[0.05] p-4">
								<p class="text-[0.82rem] uppercase tracking-[0.12em] text-gold">Pending decisions</p>
								<div class="mt-2 space-y-2">
									{#each decisions as decision}
										<div class="flex flex-wrap items-center gap-2 rounded-md border border-line bg-panel px-3 py-2">
											<span class="min-w-0 flex-1 truncate text-[0.86rem] text-ink">{decision.title}</span>
											<button class="btn btn-primary btn-sm" onclick={() => decideGurubot(decision.id, 'approve')}>Approve</button>
											<button class="btn btn-secondary btn-sm" onclick={() => decideGurubot(decision.id, 'reject')}>Reject</button>
										</div>
									{/each}
								</div>
							</div>
						{/if}
					</div>
				{:else if tab === 'endpoints'}
					<div class="border-b border-line p-4">
						<p class="text-[0.82rem] uppercase tracking-[0.1em] text-faint">AI model registry · server-authoritative fallback chain</p>
						<div class="mt-3 overflow-x-auto">
							<table class="w-full min-w-0 text-left text-[0.86rem]">
								<thead class="border-b border-line text-[0.78rem] uppercase tracking-[0.1em] text-faint"><tr><th class="py-2 pr-3 font-medium">Priority</th><th class="px-2 py-2 font-medium">Provider</th><th class="px-2 py-2 font-medium">Model</th><th class="px-2 py-2 font-medium">Rate</th><th class="px-2 py-2 font-medium">State</th></tr></thead>
								<tbody>
									{#each data.modelRegistry ?? [] as m}
										<tr class="border-b border-line/70 last:border-0">
											<td class="py-2.5 pr-3 mono text-faint">{m.priority}</td>
											<td class="px-2 py-2.5 text-ink">{m.label}</td>
											<td class="px-2 py-2.5 mono text-[0.82rem] text-muted">{m.model}</td>
											<td class="px-2 py-2.5 mono text-[0.82rem] text-muted">₦{m.nairaPer1kTokens}/1k</td>
											<td class="px-2 py-2.5"><span class="chip !px-1.5 !py-0 !text-[0.75rem] {m.enabled ? 'chip-success' : ''}">{m.enabled ? 'Active' : 'Off'}</span></td>
										</tr>
									{/each}
								</tbody>
							</table>
						</div>
					</div>
					<div class="grid gap-2 p-4 sm:grid-cols-2">
						{#each [
							['Convex cloud', data.site.convexUrl || 'PUBLIC_CONVEX_URL not set'],
							['Convex HTTP', data.site.convexSiteUrl || 'PUBLIC_CONVEX_SITE_URL not set'],
							['Request origin', data.site.origin],
							['Snapshot', when(data.overview?.at ?? data.at)]
						] as row}
							<div class="rounded-lg border border-line bg-white/[0.02] px-3 py-2.5">
								<p class="text-[0.8rem] uppercase tracking-[0.1em] text-faint">{row[0]}</p>
								<p class="mt-1 break-all text-[0.86rem] text-muted">{row[1]}</p>
							</div>
						{/each}
					</div>
				{/if}
			</section>

			<p class="mt-6 text-center text-[0.82rem] text-faint">Super-admin console · keys stay server-side · <a class="hover:text-gold" href="/api/health" target="_blank">runtime health</a></p>
		{/if}
	</main>
</div>