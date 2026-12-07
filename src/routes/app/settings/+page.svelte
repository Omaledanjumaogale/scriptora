<script lang="ts">
import { studio } from '$lib/store.svelte';
import { download } from '$lib/export';
import Icon from '$lib/components/Icon.svelte';
import PageHeader from '$lib/components/PageHeader.svelte';
import Avatar from '$lib/components/Avatar.svelte';
import { SITE } from '$lib/config';
import { BOOK_PRICE_KOBO, PREVIEW_PAGES, REFERRAL_COMMISSION_KOBO, nairaKobo } from '$lib/money';
import { disablePush, enablePush, pushPermission, pushSupported, type PushState } from '$lib/push';

type Tab = 'profile' | 'appearance' | 'reading' | 'workflow' | 'notifications' | 'referrals' | 'workspace' | 'providers' | 'data';

let tab = $state<Tab>('profile');
let name = $state(studio.user?.name ?? '');
let wsName = $state(studio.state.workspace.name);
let saved = $state(false);
let referralLoading = $state(false);
let referralLoaded = $state(false);
let pushState = $state<PushState>('default');
let pushBusy = $state(false);
let copied = $state(false);

const prefs = $derived(studio.preferences);
const providerLabel = $derived(
	studio.session?.provider === 'hub'
		? 'E-WIN central identity'
		: studio.session?.provider === 'password'
			? 'Email and password'
			: studio.session?.provider
				? `Signed in with ${studio.session.provider}`
				: 'Not signed in'
);
const price = nairaKobo(BOOK_PRICE_KOBO);
const referralLink = $derived(
	typeof location !== 'undefined' ? `${location.origin}/login?ref=${studio.referral.code}` : `${SITE.url}/login?ref=${studio.referral.code}`
);

const tabs: [Tab, string, string][] = [
	['profile', 'Profile', 'users'],
	['appearance', 'Appearance', 'sparkles'],
	['reading', 'Reading', 'book-open'],
	['workflow', 'Workflow', 'studio'],
	['notifications', 'Notifications', 'mail'],
	['referrals', 'Referrals', 'gift'],
	['workspace', 'Workspace', 'grid'],
	['providers', 'Model routing', 'server'],
	['data', 'Data & privacy', 'shield']
];

$effect(() => {
	if (tab !== 'notifications') return;
	pushState = pushSupported() ? pushPermission() : 'unsupported';
});

$effect(() => {
	if (tab !== 'referrals' || referralLoaded || !studio.session) return;
	referralLoaded = true;
	referralLoading = true;
	void studio.refreshReferrals().finally(() => (referralLoading = false));
});

function saveProfile() {
	if (!studio.user) {
		studio.notify('Sign in to edit your profile.', 'error');
		return;
	}
	studio.user.name = name.trim() || studio.user.name;
	studio.user.initials = studio.user.name
		.split(' ')
		.filter(Boolean)
		.map((part) => part[0])
		.join('')
		.slice(0, 2)
		.toUpperCase();
	studio.persist();
	saved = true;
	studio.notify('Profile saved');
	setTimeout(() => (saved = false), 2000);
}

function saveWorkspace() {
	studio.state.workspace.name = wsName.trim() || 'My studio';
	studio.persist();
	studio.notify('Workspace updated');
}

async function togglePush() {
	pushBusy = true;
	try {
		if (pushState === 'granted' && prefs.notifications.push) {
			await disablePush();
			studio.setPreferences({ notifications: { ...prefs.notifications, push: false } });
			studio.notify('Push notifications turned off for this device');
		} else {
			const result = await enablePush();
			if (result.ok) {
				studio.setPreferences({ notifications: { ...prefs.notifications, push: true } });
				studio.notify('Push notifications enabled');
			} else {
				studio.notify(result.reason ?? 'Push could not be enabled', 'error');
			}
		}
	} finally {
		pushState = pushSupported() ? pushPermission() : 'unsupported';
		pushBusy = false;
	}
}

async function copyLink() {
	try {
		await navigator.clipboard.writeText(referralLink);
		copied = true;
		setTimeout(() => (copied = false), 2000);
	} catch {
		studio.notify('Copy failed — select the link manually.', 'error');
	}
}

function exportAll() {
	download('scriptora-workspace-export.json', JSON.stringify(studio.state, null, 2), 'application/json');
	studio.notify('Workspace archive downloaded');
}

function clearDeviceCache() {
	if (!confirm('Clear this device’s offline copy of the workspace? Your account data stays on the server and reloads on next open.')) return;
	try {
		localStorage.removeItem('scriptora.workspace.v1');
		if (studio.session?.workspaceKey) localStorage.removeItem(`scriptora.workspace.v1::${studio.session.workspaceKey}`);
		navigator.serviceWorker?.controller?.postMessage({ type: 'CLEAR_ACCOUNT_CACHES' });
	} catch {
		/* storage blocked */
	}
	studio.notify('Offline copy cleared');
}
</script>

<svelte:head><title>Settings — Scriptora</title></svelte:head>

<PageHeader eyebrow="Account" title="Settings" description="Your preferences travel with your account — across browsers, tabs and the installed app. Every feature below is live; nothing here is a preview.">
	{#if saved}<span class="chip chip-success"><Icon name="check" size={11} /> Saved</span>{/if}
	<button class="btn btn-primary" onclick={saveProfile}>Save profile</button>
</PageHeader>

<div class="grid gap-5 lg:grid-cols-[190px_1fr]">
	<nav class="scrollbar-none -mx-1 flex gap-1 overflow-x-auto px-1 pb-1 lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0" aria-label="Settings sections">
		{#each tabs as [key, label, icon]}
			<button class="nav-link whitespace-nowrap {tab === key ? 'active' : ''}" onclick={() => (tab = key)} aria-current={tab === key ? 'page' : undefined}>
				<Icon name={icon} size={15} />{label}
			</button>
		{/each}
	</nav>

	<div class="min-w-0 space-y-5">
		{#if tab === 'profile'}
			<div class="card p-5">
				<h2 class="font-display text-[1.18rem] text-ink">Your profile</h2>
				<p class="mt-0.5 text-[0.84rem] text-faint">Appears on approvals, comments and the audit trail.</p>
				<div class="mt-4 flex items-center gap-4">
					<Avatar name={name} initials={studio.user?.initials} hue={studio.user?.avatarHue} size={56} />
					<div class="min-w-0">
						<p class="truncate text-[0.9rem] text-ink">{studio.user?.email ?? 'Not signed in'}</p>
						<p class="mt-0.5 text-[0.82rem] text-faint">{providerLabel}</p>
					</div>
				</div>
				<div class="mt-5 grid gap-4 sm:grid-cols-2">
					<div><label class="label" for="n">Full name</label><input id="n" class="input" bind:value={name} autocomplete="name" /></div>
					<div><label class="label" for="e">Email</label><input id="e" class="input" type="email" value={studio.user?.email ?? ''} disabled /></div>
				</div>
				<div class="mt-4 grid gap-4 sm:grid-cols-2">
					<div><label class="label" for="role">Role</label><input id="role" class="input" value="Owner" disabled /></div>
					<div><label class="label" for="tz">Timezone</label><input id="tz" class="input" value={Intl.DateTimeFormat().resolvedOptions().timeZone} disabled /></div>
				</div>
			</div>

			<div class="card p-5">
				<h2 class="font-display text-[1.18rem] text-ink">E-WIN identity</h2>
				<p class="mt-0.5 text-[0.84rem] text-faint">Your unique ID on the central E-WIN platform. It tracks referrals, wallet payments and the downline you build.</p>
				<div class="mt-4 grid gap-3 sm:grid-cols-2">
					<div class="rounded-lg border border-line bg-white/[0.02] px-3 py-2.5">
						<p class="text-[0.78rem] uppercase tracking-[0.1em] text-faint">E-WIN user ID</p>
						<p class="mono mt-1 truncate text-[0.86rem] text-gold">{studio.referral.ewinUserId || 'Issued on hub sign-in'}</p>
					</div>
					<div class="rounded-lg border border-line bg-white/[0.02] px-3 py-2.5">
						<p class="text-[0.78rem] uppercase tracking-[0.1em] text-faint">Referral code</p>
						<p class="mono mt-1 truncate text-[0.86rem] text-ink">{studio.referral.code || '—'}</p>
					</div>
				</div>
				<div class="mt-4 flex flex-wrap gap-2">
					<a class="btn btn-secondary btn-sm" href={SITE.ewinHub} target="_blank" rel="noopener noreferrer"><Icon name="globe" size={13} /> E-WIN hub</a>
					<a class="btn btn-secondary btn-sm" href={SITE.guruBot} target="_blank" rel="noopener noreferrer"><Icon name="sparkles" size={13} /> GuruBot workspace OS</a>
					{#if studio.session?.isSuperAdmin}
						<a class="btn btn-primary btn-sm" href="/admin"><Icon name="shield" size={13} /> Admin console</a>
					{/if}
				</div>
			</div>
		{:else if tab === 'appearance'}
			<div class="card p-5">
				<h2 class="section-title text-[1.18rem]">Appearance</h2>
				<p class="mt-0.5 text-[0.84rem] text-faint">Applied instantly on this device and synced to your account.</p>

				<p class="label mt-5">Accent</p>
				<div class="mt-2 flex flex-wrap gap-2">
					{#each [['gold', '#e0b872', 'Gold'], ['teal', '#7dd3c0', 'Teal'], ['violet', '#a78bfa', 'Violet'], ['rose', '#f0a0a8', 'Rose']] as [value, swatch, label]}
						<button
							class="flex items-center gap-2 rounded-full border px-3 py-1.5 text-[0.84rem] transition {prefs.appearance.accent === value ? 'border-gold/60 bg-gold/10 text-ink' : 'border-line bg-white/[0.02] text-muted hover:border-line-strong'}"
							onclick={() => studio.setPreferences({ appearance: { ...prefs.appearance, accent: value as typeof prefs.appearance.accent } })}
							aria-pressed={prefs.appearance.accent === value}
						>
							<span class="h-3 w-3 rounded-full" style="background:{swatch}"></span>{label}
						</button>
					{/each}
				</div>

				<div class="mt-5 grid gap-5 sm:grid-cols-2">
					<div>
						<p class="label">Density</p>
						<div class="mt-2 grid grid-cols-2 gap-2">
							{#each [['comfortable', 'Comfortable'], ['compact', 'Compact']] as [value, label]}
								<button class="btn btn-sm {prefs.appearance.density === value ? 'btn-primary' : 'btn-secondary'}" onclick={() => studio.setPreferences({ appearance: { ...prefs.appearance, density: value as 'comfortable' | 'compact' } })} aria-pressed={prefs.appearance.density === value}>{label}</button>
							{/each}
						</div>
					</div>
					<div>
						<p class="label">Motion</p>
						<div class="mt-2 grid grid-cols-2 gap-2">
							{#each [['full', 'Full 3D'], ['reduced', 'Reduced']] as [value, label]}
								<button class="btn btn-sm {prefs.appearance.motion === value ? 'btn-primary' : 'btn-secondary'}" onclick={() => studio.setPreferences({ appearance: { ...prefs.appearance, motion: value as 'full' | 'reduced' } })} aria-pressed={prefs.appearance.motion === value}>{label}</button>
							{/each}
						</div>
					</div>
				</div>

				<div class="mt-5">
					<label class="label" for="scale">Text size <span class="text-gold">{Math.round(prefs.appearance.fontScale * 100)}%</span></label>
					<input id="scale" class="mt-2 w-full accent-[#e0b872]" type="range" min="0.9" max="1.15" step="0.05" value={prefs.appearance.fontScale} oninput={(event) => studio.setPreferences({ appearance: { ...prefs.appearance, fontScale: Number(event.currentTarget.value) } })} />
					<p class="mt-1 text-[0.8rem] text-faint">Scales the whole interface. Useful on smaller phones and tablets.</p>
				</div>

				<label class="mt-5 flex items-center justify-between rounded-lg border border-line bg-white/[0.02] px-3 py-2.5">
					<span>
						<span class="block text-[0.86rem] text-ink">3D press & glow</span>
						<span class="block text-[0.8rem] text-faint">Depth and light feedback when a control is pressed.</span>
					</span>
					<input type="checkbox" class="h-4 w-4 accent-[#e0b872]" checked={prefs.appearance.glow} onchange={(event) => studio.setPreferences({ appearance: { ...prefs.appearance, glow: event.currentTarget.checked } })} />
				</label>
			</div>
		{:else if tab === 'reading'}
			<div class="card p-5">
				<h2 class="font-display text-[1.18rem] text-ink">Reading</h2>
				<p class="mt-0.5 text-[0.84rem] text-faint">Typography for the in-app reader and every book preview.</p>
				<div class="mt-5 grid gap-5 sm:grid-cols-2">
					<div>
						<label class="label" for="rfs">Font size <span class="text-gold">{prefs.reading.fontSize}px</span></label>
						<input id="rfs" class="mt-2 w-full accent-[#e0b872]" type="range" min="16" max="26" step="1" value={prefs.reading.fontSize} oninput={(event) => studio.setPreferences({ reading: { ...prefs.reading, fontSize: Number(event.currentTarget.value) } })} />
					</div>
					<div>
						<label class="label" for="rlh">Line height <span class="text-gold">{prefs.reading.lineHeight.toFixed(2)}</span></label>
						<input id="rlh" class="mt-2 w-full accent-[#e0b872]" type="range" min="1.4" max="2.1" step="0.05" value={prefs.reading.lineHeight} oninput={(event) => studio.setPreferences({ reading: { ...prefs.reading, lineHeight: Number(event.currentTarget.value) } })} />
					</div>
				</div>
				<p class="label mt-5">Page theme</p>
				<div class="mt-2 grid grid-cols-3 gap-2">
					{#each [['ink', 'Night', '#0f131a', '#ece9e2'], ['paper', 'Paper', '#f7f3ea', '#241f18'], ['sepia', 'Sepia', '#efe3cd', '#3a2f21']] as [value, label, bg, fg]}
						<button class="rounded-lg border p-3 text-left transition {prefs.reading.theme === value ? 'border-gold/60' : 'border-line hover:border-line-strong'}" style="background:{bg};color:{fg}" onclick={() => studio.setPreferences({ reading: { ...prefs.reading, theme: value as typeof prefs.reading.theme } })} aria-pressed={prefs.reading.theme === value}>
							<span class="block text-[0.86rem] font-medium">{label}</span>
							<span class="mt-1 block text-[0.78rem] opacity-70">Aa Bb Cc</span>
						</button>
					{/each}
				</div>
				<div class="mt-5 rounded-lg border border-line bg-white/[0.02] px-3 py-2.5 text-[0.84rem] leading-relaxed text-muted">
					Every reader gets the first <strong class="text-ink">3 pages</strong> free. The complete e-book unlocks for <strong class="text-gold">{price}</strong> from your E-WIN central wallet.
				</div>
			</div>
		{:else if tab === 'workflow'}
			<div class="card p-5">
				<h2 class="font-display text-[1.18rem] text-ink">Workflow defaults</h2>
				<p class="mt-0.5 text-[0.84rem] text-faint">New books start with these values. Every title can still override them.</p>
				<div class="mt-4 grid gap-4 sm:grid-cols-2">
					<div><label class="label" for="genre">Default genre</label><input id="genre" class="input" value={prefs.workflow.genre} oninput={(event) => studio.setPreferences({ workflow: { ...prefs.workflow, genre: event.currentTarget.value } })} /></div>
					<div><label class="label" for="audience">Audience</label><input id="audience" class="input" value={prefs.workflow.audience} oninput={(event) => studio.setPreferences({ workflow: { ...prefs.workflow, audience: event.currentTarget.value } })} /></div>
					<div><label class="label" for="words">Target words</label><input id="words" class="input" type="number" min="10000" max="250000" step="5000" value={prefs.workflow.targetWords} oninput={(event) => studio.setPreferences({ workflow: { ...prefs.workflow, targetWords: Number(event.currentTarget.value) } })} /></div>
					<div><label class="label" for="chapters">Chapters</label><input id="chapters" class="input" type="number" min="3" max="60" value={prefs.workflow.chapters} oninput={(event) => studio.setPreferences({ workflow: { ...prefs.workflow, chapters: Number(event.currentTarget.value) } })} /></div>
					<div>
						<label class="label" for="autonomy">Autonomy</label>
						<select id="autonomy" class="select" value={prefs.workflow.autonomy} onchange={(event) => studio.setPreferences({ workflow: { ...prefs.workflow, autonomy: event.currentTarget.value as typeof prefs.workflow.autonomy } })}>
							<option value="copilot">Copilot — approve every scene</option>
							<option value="supervised">Supervised — approve chapter gates</option>
							<option value="autonomous">Autonomous — run to review</option>
						</select>
					</div>
					<div>
						<label class="label" for="palette">Cover palette</label>
						<select id="palette" class="select" value={prefs.workflow.coverPalette} onchange={(event) => studio.setPreferences({ workflow: { ...prefs.workflow, coverPalette: event.currentTarget.value as typeof prefs.workflow.coverPalette } })}>
							{#each ['midnight', 'parchment', 'forest', 'oxide', 'violet', 'bone'] as palette}<option value={palette}>{palette}</option>{/each}
						</select>
					</div>
					<div><label class="label" for="language">Language</label><input id="language" class="input" value={prefs.workflow.language} oninput={(event) => studio.setPreferences({ workflow: { ...prefs.workflow, language: event.currentTarget.value } })} /></div>
				</div>
			</div>
		{:else if tab === 'notifications'}
			<div class="card p-5">
				<h2 class="font-display text-[1.18rem] text-ink">Notifications</h2>
				<p class="mt-0.5 text-[0.84rem] text-faint">Optional push, plus the in-app activity feed that always works.</p>
				<div class="mt-4 space-y-2.5">
					<div class="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-white/[0.02] px-3 py-2.5">
						<div class="min-w-0">
							<p class="text-[0.86rem] text-ink">Push notifications</p>
							<p class="text-[0.8rem] text-faint">
								{#if pushState === 'unsupported'}This browser does not support push.
								{:else if pushState === 'denied'}Blocked in browser settings — enable notifications for this site.
								{:else if prefs.notifications.push && pushState === 'granted'}Enabled on this device.
								{:else}Off. You will still see everything in the activity feed.{/if}
							</p>
						</div>
						<button class="btn btn-sm {prefs.notifications.push ? 'btn-secondary' : 'btn-primary'}" onclick={togglePush} disabled={pushBusy || pushState === 'unsupported' || pushState === 'denied'}>
							{#if pushBusy}<Icon name="loader" size={12} class="animate-spin" /> Working…{:else if prefs.notifications.push}Turn off{:else}Enable push{/if}
						</button>
					</div>
					{#each [['Email receipts and access confirmations', 'email'], ['Product updates and new studio features', 'product']] as [label, key]}
						<label class="flex items-center justify-between rounded-lg border border-line bg-white/[0.02] px-3 py-2.5">
							<span class="text-[0.86rem] text-muted">{label}</span>
							<input type="checkbox" class="h-4 w-4 accent-[#e0b872]" checked={prefs.notifications[key as 'email' | 'product']} onchange={(event) => studio.setPreferences({ notifications: { ...prefs.notifications, [key]: event.currentTarget.checked } })} />
						</label>
					{/each}
				</div>
			</div>
		{:else if tab === 'referrals'}
			<div class="card relative overflow-hidden border-gold/25 bg-gradient-to-br from-gold/[0.07] via-panel to-panel p-5">
				<div class="pointer-events-none absolute -right-10 -top-10 h-[180px] w-[180px] rounded-full bg-gold/[0.1] blur-[60px]"></div>
				<div class="relative">
					<p class="eyebrow">Downline compensation</p>
					<h2 class="mt-1 font-display text-[1.38rem] text-ink">Earn 25% of every book your referrals publish.</h2>
					<p class="mt-1.5 max-w-[62ch] text-[0.86rem] leading-relaxed text-muted">
						Every successful {nairaKobo(BOOK_PRICE_KOBO)} e-book payment from an author who joined with your code credits <strong class="text-gold">{nairaKobo(REFERRAL_COMMISSION_KOBO)}</strong> to your E-WIN central wallet — automatically, for as long as they publish. Paid continuously, never once.
					</p>
					<div class="mt-4 flex flex-wrap items-center gap-2">
						<code class="mono truncate rounded-lg border border-line bg-canvas/60 px-3 py-2 text-[0.84rem] text-gold">{studio.referral.code || '—'}</code>
						<button class="btn btn-secondary btn-sm" onclick={copyLink}><Icon name={copied ? 'check' : 'copy'} size={12} /> {copied ? 'Copied' : 'Copy invite link'}</button>
						<a class="btn btn-ghost btn-sm" href={referralLink}><Icon name="arrow-right" size={12} /> Open link</a>
					</div>
					<p class="mt-2 text-[0.8rem] text-faint">Your E-WIN user ID <span class="mono text-muted">{studio.referral.ewinUserId || '—'}</span> is the attribution key across the ecosystem.</p>
				</div>
			</div>

			<div class="grid gap-4 sm:grid-cols-3">
				{#each [['Downline', String(studio.referral.downline.length), 'users'], ['Clicks to sales', String(studio.referral.commissions.length), 'book-open'], ['Earned', nairaKobo(studio.referral.earnedKobo), 'wallet']] as [label, value, icon]}
					<div class="card flex items-center gap-3 p-4">
						<span class="flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-white/[0.03] text-gold"><Icon name={icon} size={15} /></span>
						<div><p class="text-[0.78rem] uppercase tracking-[0.1em] text-faint">{label}</p><p class="text-[0.94rem] font-semibold text-ink">{value}</p></div>
					</div>
				{/each}
			</div>

			<div class="card">
				<div class="flex items-center justify-between border-b border-line px-5 py-3.5">
					<h2 class="font-display text-[1.06rem] text-ink">Commission ledger</h2>
					{#if referralLoading}<Icon name="loader" size={13} class="animate-spin text-faint" />{/if}
				</div>
				{#if studio.referral.commissions.length}
					{#each studio.referral.commissions as entry}
						<div class="table-row flex flex-wrap items-center gap-2 px-5 py-2.5">
							<div class="min-w-0 flex-1">
								<p class="truncate text-[0.84rem] text-ink">{entry.from} · {entry.bookTitle}</p>
								<p class="text-[0.78rem] text-faint">{new Date(entry.at).toLocaleDateString('en-NG', { dateStyle: 'medium' })} · {Math.round(entry.rate * 100)}%</p>
							</div>
							<span class="mono text-[0.84rem] text-gold">{nairaKobo(entry.amountKobo)}</span>
							<span class="chip !text-[0.75rem] {entry.status === 'credited' ? 'chip-success' : 'chip-gold'}">{entry.status}</span>
						</div>
					{/each}
				{:else}
					<p class="px-5 py-8 text-center text-[0.84rem] text-faint">No commissions yet. Share your link — every {nairaKobo(BOOK_PRICE_KOBO)} payment from your downline credits {nairaKobo(REFERRAL_COMMISSION_KOBO)} here.</p>
				{/if}
			</div>

			<div class="card">
				<div class="border-b border-line px-5 py-3.5"><h2 class="font-display text-[1.06rem] text-ink">Your downline</h2></div>
				{#if studio.referral.downline.length}
					{#each studio.referral.downline as member}
						<div class="table-row flex items-center gap-2 px-5 py-2.5">
							<span class="min-w-0 flex-1 truncate text-[0.84rem] text-ink">{member.name}</span>
							<span class="text-[0.78rem] text-faint">{member.purchases} purchases</span>
							<span class="mono text-[0.82rem] text-teal">{nairaKobo(member.earnedKobo)}</span>
						</div>
					{/each}
				{:else}
					<p class="px-5 py-6 text-center text-[0.84rem] text-faint">No referred authors yet. Your first invite is one copy away.</p>
				{/if}
			</div>
		{:else if tab === 'workspace'}
			<div class="card p-5">
				<h2 class="font-display text-[1.18rem] text-ink">Workspace</h2>
				<div class="mt-4 grid gap-4 sm:grid-cols-2">
					<div><label class="label" for="w">Name</label><input id="w" class="input" bind:value={wsName} /></div>
					<div><label class="label" for="plan">Plan</label><input id="plan" class="input" value={`Pay per completed e-book · ${nairaKobo(BOOK_PRICE_KOBO)} (NGN)`} disabled /></div>
				</div>
				<div class="mt-4 rounded-lg border border-line bg-white/[0.02] p-3">
					<p class="text-[0.78rem] uppercase tracking-[0.1em] text-faint">Workspace key</p>
					<p class="mono mt-1 truncate text-[0.82rem] text-muted">{studio.session?.workspaceKey ?? studio.state.workspace.id}</p>
				</div>
				<div class="mt-4 flex justify-end"><button class="btn btn-primary" onclick={saveWorkspace}>Save workspace</button></div>
			</div>
		{:else if tab === 'providers'}
			<div class="card p-5">
				<h2 class="font-display text-[1.18rem] text-ink">Model routing</h2>
				<p class="mt-0.5 text-[0.84rem] text-faint">Provider keys are server-side secrets. The live routing table below is the one your drafts actually use.</p>
				<div class="mt-4 space-y-2">
					{#each studio.state.workspace.providers as provider}
						<div class="flex items-center gap-3 rounded-lg border border-line bg-white/[0.02] px-3 py-2.5">
							<span class="flex h-8 w-8 items-center justify-center rounded-md border border-line bg-panel text-[0.78rem] font-semibold uppercase text-gold">{provider.name.slice(0, 2)}</span>
							<div class="min-w-0 flex-1">
								<p class="text-[0.88rem] text-ink">{provider.name}</p>
								<p class="truncate text-[0.78rem] text-faint">{provider.models.join(' · ')}</p>
							</div>
							<span class="chip !text-[0.75rem] {provider.connected ? 'chip-teal' : ''}">{provider.connected ? 'Active' : 'Standby'}</span>
						</div>
					{/each}
				</div>
				<p class="mt-3 text-[0.8rem] leading-relaxed text-faint">Routing follows the operator's registry: AGNES first, then OpenAI, then the built-in studio engine. Ask your operator to change priorities.</p>
			</div>
		{:else if tab === 'data'}
			<div class="card p-5">
				<h2 class="font-display text-[1.18rem] text-ink">Data & privacy</h2>
				<p class="mt-0.5 text-[0.84rem] text-faint">Your manuscript stays yours. Exports never leave the device unless you archive them.</p>
				<div class="mt-4 space-y-2">
					<button class="btn btn-secondary w-full justify-between" onclick={exportAll}><span class="flex items-center gap-2"><Icon name="download" size={14} /> Download workspace archive</span><Icon name="arrow-right" size={13} /></button>
					<button class="btn btn-secondary w-full justify-between" onclick={clearDeviceCache}><span class="flex items-center gap-2"><Icon name="server" size={14} /> Clear this device’s offline copy</span><Icon name="arrow-right" size={13} /></button>
					<button class="btn btn-secondary w-full justify-between" onclick={() => studio.logout()}><span class="flex items-center gap-2"><Icon name="logout" size={14} /> Sign out everywhere</span><Icon name="arrow-right" size={13} /></button>
				</div>
			</div>
			<div class="card p-5">
				<h2 class="font-display text-[1.18rem] text-ink">Sync</h2>
				<div class="mt-2 flex items-center gap-2 text-[0.84rem]">
					<span class="h-2 w-2 rounded-full {studio.syncStatus === 'live' ? 'bg-teal' : studio.syncStatus === 'offline' ? 'bg-danger' : 'bg-gold'}"></span>
					<span class="text-muted">{studio.syncStatus === 'live' ? 'Live across your devices' : studio.syncStatus === 'saving' ? 'Syncing…' : studio.syncStatus === 'connecting' ? 'Connecting…' : studio.syncStatus === 'offline' ? 'Offline — changes saved on this device' : 'Local only — sign in to sync'}</span>
				</div>
				{#if studio.syncError}<p class="mt-2 text-[0.8rem] text-danger">{studio.syncError}</p>{/if}
			</div>
		{/if}
	</div>
</div>