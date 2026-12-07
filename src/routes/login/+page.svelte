<script lang="ts">
import { studio } from '$lib/store.svelte';
import { goto } from '$app/navigation';
import { page } from '$app/state';
import { onMount } from 'svelte';
import Icon from '$lib/components/Icon.svelte';
import { SPECIALISTS } from '$lib/roster';
import { BOOK_PRICE_KOBO, PREVIEW_PAGES, nairaKobo } from '$lib/money';

let loading = $state(false);
let error = $state('');
let invitedBy = $state('');
let mode = $state<'signin' | 'create'>('signin');
let email = $state('');
let password = $state('');
let fullName = $state('');

async function submitPassword() {
	if (!email.includes('@') || password.length < 8) {
		error = mode === 'create'
			? 'Enter your name, a valid email and a password of at least 8 characters.'
			: 'Enter a valid email and your password.';
		return;
	}
	loading = true;
	error = '';
	try {
		const res = await fetch(mode === 'create' ? '/api/auth/register' : '/api/auth/login', {
			method: 'POST',
			credentials: 'same-origin',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify(mode === 'create' ? { name: fullName, email, password, ref: invitedBy || undefined } : { email, password })
		});
		const body = (await res.json()) as { error?: string };
		if (!res.ok) throw new Error(body.error ?? 'Sign-in failed');
		password = '';
		await goto('/app');
	} catch (err) {
		error = err instanceof Error ? err.message : 'Sign-in failed';
	} finally {
		loading = false;
	}
}

onMount(() => {
	studio.init();
	// searchParams are unavailable while the page is being prerendered, so they
	// are read here in the browser only.
	const queryError = page.url.searchParams.get('error');
	if (queryError) error = decodeURIComponent(queryError);
	invitedBy = (page.url.searchParams.get('ref') ?? '').toUpperCase().slice(0, 24);
});

function sso(provider: 'Google' | 'GitHub' | 'hub') {
	loading = true;
	goto(
		provider === 'Google'
			? '/api/auth/google'
			: provider === 'GitHub'
				? '/api/auth/github'
				: 'https://ewinproject.org/api/sso/start?platform=scriptora&return=https%3A%2F%2Fscriptora.ewinproject.org%2Fapi%2Fauth%2Fhub%2Fcallback'
	);
}
</script>

<svelte:head><title>Sign in — Scriptora</title></svelte:head>

<main class="grid min-h-screen lg:grid-cols-[1.05fr_.95fr]">
	<!-- left editorial panel -->
	<div class="grain relative hidden overflow-hidden border-r border-line bg-canvas-2 lg:block">
		<div class="pointer-events-none absolute -left-20 top-10 h-[420px] w-[420px] rounded-full bg-gold/[0.07] blur-[110px]"></div>
		<div class="pointer-events-none absolute bottom-0 right-0 h-[380px] w-[380px] rounded-full bg-teal/[0.05] blur-[110px]"></div>
		<div class="relative flex h-full flex-col justify-between p-12">
			<a href="/" class="flex items-center gap-2.5">
				<span class="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-gold to-gold-deep text-[#201607]">
					<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 3h11a3 3 0 0 1 3 3v15H8a3 3 0 0 1-3-3z"/><path d="M9 8h6M9 12h6M9 16h3"/></svg>
				</span>
				<span class="font-display text-[1.25rem]">Scriptora</span>
			</a>
			<div class="max-w-[460px]">
				<div class="mb-5 flex items-center gap-2 text-[0.82rem] uppercase tracking-[0.16em] text-gold">
					<span class="h-px w-8 bg-gold/50"></span> E-WIN Project · Publishing
				</div>
				<blockquote class="font-display text-[1.88rem] leading-[1.35] text-ink/95">
					“One studio where the manuscript, the canon, the cover and the export agree with each other — and the wallet that pays for them is the same wallet across the ecosystem.”
				</blockquote>
				<div class="mt-7 flex items-center gap-3">
					<span class="flex h-9 w-9 items-center justify-center rounded-full border border-gold/25 bg-gold/10 text-gold"><Icon name="shield" size={16} /></span>
					<div>
						<p class="text-[0.9rem] text-ink">E-WIN central identity</p>
						<p class="text-[0.84rem] text-faint">Google · GitHub · hub SSO — one wallet, one ledger</p>
					</div>
				</div>
			</div>
			<div class="grid grid-cols-3 gap-4 border-t border-line pt-6">
				{#each [[String(PREVIEW_PAGES), 'free preview pages'], [nairaKobo(BOOK_PRICE_KOBO), 'per complete e-book'], [String(SPECIALISTS.length), 'specialist agents']] as [v, l]}
					<div>
						<p class="font-display text-[1.38rem] text-ink">{v}</p>
						<p class="mt-0.5 text-[0.8rem] uppercase tracking-[0.12em] text-faint">{l}</p>
					</div>
				{/each}
			</div>
		</div>
	</div>

	<!-- form -->
	<div class="flex items-center justify-center px-5 py-12">
		<div class="w-full max-w-[400px]">
			<a href="/" class="mb-10 flex items-center gap-2.5 lg:hidden">
				<span class="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-gold to-gold-deep text-[#201607]"><Icon name="feather" size={15} /></span>
				<span class="font-display text-[1.25rem]">Scriptora</span>
			</a>
			<p class="eyebrow">Workspace access</p>
			<h1 class="mt-2 font-display text-[2rem] leading-tight">Sign in to the studio.</h1>
			<p class="mt-2 text-[0.94rem] text-muted">Continue with email and password, or use Google, GitHub or your E-WIN account — one wallet, one ledger either way.</p>

			{#if invitedBy}
				<p class="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-gold/25 bg-gold/[0.06] px-2.5 py-1.5 text-[0.84rem] text-gold">
					<Icon name="gift" size={12} /> Invited by <span class="mono">{invitedBy}</span> — linked to your account after sign-in
				</p>
			{/if}
			{#if error}<p class="mt-4 text-[0.88rem] text-danger">{error}</p>{/if}
			<!-- email + password -->
			<form class="mt-5 grid gap-2.5" onsubmit={(e) => { e.preventDefault(); void submitPassword(); }}>
				<div class="flex rounded-xl border border-line bg-white/[0.02] p-1 text-[0.9rem]">
					<button type="button" class="flex-1 rounded-lg px-3 py-2 {mode === 'signin' ? 'bg-gold/15 font-semibold text-gold' : 'text-muted'}" onclick={() => { mode = 'signin'; error = ''; }}>Sign in</button>
					<button type="button" class="flex-1 rounded-lg px-3 py-2 {mode === 'create' ? 'bg-gold/15 font-semibold text-gold' : 'text-muted'}" onclick={() => { mode = 'create'; error = ''; }}>Create account</button>
				</div>
				{#if mode === 'create'}
					<div>
						<label class="label" for="login-name">Full name</label>
						<input id="login-name" class="input" type="text" bind:value={fullName} autocomplete="name" placeholder="Your name" />
					</div>
				{/if}
				<div>
					<label class="label" for="login-email">Email</label>
					<input id="login-email" class="input" type="email" bind:value={email} autocomplete="email" placeholder="you@example.com" />
				</div>
				<div>
					<label class="label" for="login-password">Password</label>
					<input id="login-password" class="input" type="password" bind:value={password} autocomplete={mode === 'create' ? 'new-password' : 'current-password'} placeholder="••••••••" />
				</div>
				<button class="btn btn-primary w-full mt-1" type="submit" disabled={loading}>
					{#if loading}<span class="text-[0.9rem]">Working…</span>{:else}{mode === 'create' ? 'Create my studio account' : 'Sign in with email'}{/if}
				</button>
			</form>

			<div class="my-5 flex items-center gap-3 text-[0.82rem] uppercase tracking-[0.14em] text-faint">
				<span class="h-px flex-1 bg-line"></span> or continue with <span class="h-px flex-1 bg-line"></span>
			</div>

			<div class="grid gap-2">
				<button class="btn btn-secondary w-full" disabled={loading} onclick={() => sso('Google')}>
					<svg width="15" height="15" viewBox="0 0 24 24"><path fill="#4285F4" d="M22.5 12.2c0-.8-.1-1.5-.2-2.2H12v4.2h5.9a5 5 0 0 1-2.2 3.3v2.7h3.6c2.1-1.9 3.2-4.8 3.2-8z"/><path fill="#34A853" d="M12 23c2.8 0 5.2-.9 7-2.5l-3.6-2.7c-1 .7-2.2 1.1-3.4 1.1-2.7 0-5-1.8-5.8-4.3H2.5v2.8A11 11 0 0 0 12 23z"/><path fill="#FBBC05" d="M6.2 14.6a6.6 6.6 0 0 1 0-4.2V7.6H2.5a11 11 0 0 0 0 9.8z"/><path fill="#EA4335" d="M12 5.4c1.5 0 2.9.5 4 1.5l3-3A11 11 0 0 0 2.5 7.6l3.7 2.8C7 7.9 9.3 5.4 12 5.4z"/></svg>
					Continue with Google
				</button>
				<button class="btn btn-secondary w-full" disabled={loading} onclick={() => sso('GitHub')}>
					<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M12 .7a11.3 11.3 0 0 0-3.6 22c.6.1.8-.2.8-.5v-1.9c-3.2.7-3.9-1.4-3.9-1.4-.5-1.3-1.3-1.7-1.3-1.7-1.1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.8 1.3 3.4 1 .1-.8.4-1.3.8-1.6-2.5-.3-5.2-1.3-5.2-5.7 0-1.3.5-2.3 1.2-3.1-.1-.3-.5-1.5.1-3.1 0 0 1-.3 3.2 1.2a11 11 0 0 1 5.8 0C17 4.9 18 5.2 18 5.2c.6 1.6.2 2.8.1 3.1.8.8 1.2 1.8 1.2 3.1 0 4.4-2.6 5.4-5.2 5.7.4.4.8 1.1.8 2.2v3.1c0 .3.2.6.8.5A11.3 11.3 0 0 0 12 .7z"/></svg>
					Continue with GitHub
				</button>
				<button class="btn btn-ghost w-full !text-[0.86rem]" disabled={loading} onclick={() => sso('hub')}>
					<Icon name="shield" size={13} /> Continue with your E-WIN account
				</button>
			</div>

			<div class="mt-6 rounded-xl border border-line bg-white/[0.02] p-4">
				<p class="flex items-center gap-2 text-[0.88rem] font-medium text-gold"><Icon name="shield" size={14} /> Secure sign-in</p>
				<p class="mt-1.5 text-[0.86rem] leading-relaxed text-muted">Your workspace, manuscripts and wallet ledger are bound to your account. Sessions are signed server-side and expire after 7 days.</p>
			</div>

			<p class="mt-6 text-center text-[0.82rem] leading-relaxed text-faint">Protected by the E-WIN Project Ecosystem. All billing in Nigeria Naira (NGN).</p>
		</div>
	</div>
</main>