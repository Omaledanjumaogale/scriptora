<script lang="ts">
import { page } from '$app/state';
import Icon from '$lib/components/Icon.svelte';
</script>

<svelte:head>
	<title>{page.status === 404 ? 'Page not found' : 'Something went wrong'} — Scriptora</title>
</svelte:head>

<div class="flex min-h-screen flex-col bg-canvas text-ink">
	<div class="pointer-events-none fixed inset-0 overflow-hidden">
		<div class="absolute -left-40 top-0 h-[420px] w-[420px] rounded-full bg-gold/[0.05] blur-[110px]"></div>
		<div class="absolute right-0 top-1/3 h-[500px] w-[500px] rounded-full bg-teal/[0.035] blur-[130px]"></div>
	</div>

	<header class="relative z-10 flex h-[64px] items-center border-b border-line px-5 sm:px-8">
		<a href="/" class="flex items-center gap-2.5" aria-label="Scriptora home">
			<span class="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-gold to-gold-deep text-[#201607]">
				<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 3h11a3 3 0 0 1 3 3v15H8a3 3 0 0 1-3-3z"/><path d="M9 8h6M9 12h6M9 16h3"/></svg>
			</span>
			<span class="font-display text-[1.18rem]">Scriptora</span>
		</a>
	</header>

	<main class="relative z-10 mx-auto flex w-full max-w-[560px] flex-1 flex-col justify-center px-5 py-16">
		<p class="eyebrow">{page.status === 404 ? 'Page not found' : `Error ${page.status}`}</p>
		<h1 class="mt-2 font-display text-[2.25rem] leading-tight">
			{page.status === 404 ? 'This page is not in the archive.' : 'The studio hit an unexpected page.'}
		</h1>
		<p class="mt-3 text-[0.94rem] leading-relaxed text-muted">
			{#if page.status === 404}
				The address <span class="mono text-ink/80">{page.url.pathname}</span> does not match any manuscript, route or
				export in Scriptora. If you followed a link to a book created in another session, open the library and pick it
				up from there.
			{:else}
				The studio could not render this page. Your manuscripts are safe — workspace data lives in your browser and in
				the live Convex backend, not on this page.
			{/if}
		</p>
		<div class="mt-7 flex flex-wrap gap-3">
			<a href="/app" class="btn btn-primary"><Icon name="library" size={15} /> Open the studio</a>
			<a href="/app/library" class="btn btn-secondary"><Icon name="book-open" size={15} /> Book library</a>
			<a href="/" class="btn btn-ghost"><Icon name="home" size={15} /> Home</a>
		</div>
		<div class="mt-10 rounded-xl border border-line bg-white/[0.02] p-4">
			<p class="text-[0.82rem] uppercase tracking-[0.12em] text-faint">Ecosystem</p>
			<p class="mt-1.5 text-[0.88rem] leading-relaxed text-muted">
				Scriptora is part of the
				<a class="text-gold hover:underline" href="https://ewinproject.org" target="_blank" rel="noreferrer">E-WIN Project Ecosystem</a>.
				If the service is temporarily limited, the static shell and this recovery page keep navigation available.
			</p>
		</div>
	</main>
</div>