<script lang="ts">
import { onMount } from 'svelte';
import { studio } from '$lib/store.svelte';
import Icon from '$lib/components/Icon.svelte';

let show = $state(false);
let expanded = $state(false);
let deferredPrompt: (Event & { prompt?: () => Promise<void> }) | null = null;

onMount(() => {
	const standalone =
		window.matchMedia('(display-mode: standalone)').matches ||
		(window.navigator as unknown as { standalone?: boolean }).standalone === true;
	const dismissed = localStorage.getItem('scriptora.a2hs.dismissed') === '1';
	const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !/CriOS|FxiOS|EdgiOS/.test(navigator.userAgent);
	if (standalone || dismissed) return;

	// Chromium-style install prompt.
	window.addEventListener('beforeinstallprompt', (event) => {
		event.preventDefault();
		deferredPrompt = event as Event & { prompt?: () => Promise<void> };
		if (!isIOS) show = true;
	});

	// iOS/iPadOS: no native prompt — show the Add to Home Screen guidance.
	if (isIOS) {
		setTimeout(() => {
			show = true;
		}, 4000);
	}
});

function accept() {
	if (expanded) {
		dismiss();
		return;
	}
	if (deferredPrompt?.prompt) {
		void deferredPrompt.prompt();
		deferredPrompt = null;
	} else {
		expanded = true;
	}
}

function dismiss() {
	show = false;
	localStorage.setItem('scriptora.a2hs.dismissed', '1');
}
</script>

{#if show}
	<div
		class="fixed inset-x-4 bottom-[calc(env(safe-area-inset-bottom)+5.5rem)] z-[70] rounded-xl border border-gold/25 bg-canvas-2/95 p-4 shadow-2xl backdrop-blur-xl sm:bottom-4 sm:mx-auto sm:max-w-[420px] lg:bottom-4"
		role="dialog"
		aria-label="Install Scriptora"
	>
		<div class="flex items-start gap-3">
			<span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-gold to-gold-deep text-[#201607]">
				<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 3h11a3 3 0 0 1 3 3v15H8a3 3 0 0 1-3-3z"/><path d="M9 8h6M9 12h6M9 16h3"/></svg>
			</span>
			<div class="min-w-0 flex-1">
				<p class="text-[0.92rem] font-semibold text-ink">Install Scriptora on this device</p>
				{#if expanded}
					<ol class="mt-2 space-y-1 text-[0.86rem] leading-relaxed text-muted">
						<li>1 · Tap the <span class="font-semibold text-ink">Share</span> button in Safari's toolbar.</li>
						<li>2 · Scroll and tap <span class="font-semibold text-ink">Add to Home Screen</span>.</li>
						<li>3 · Tap <span class="font-semibold text-ink">Add</span> — Scriptora opens full-screen with offline support.</li>
					</ol>
				{:else}
					<p class="mt-1 text-[0.86rem] leading-relaxed text-muted">
						Install as an app to keep writing offline — your work syncs when you reconnect.
					</p>
				{/if}
				<div class="mt-2.5 flex gap-2">
					<button class="btn btn-primary btn-sm" onclick={accept}>{expanded ? 'Done' : 'Install'}</button>
					<button class="btn btn-ghost btn-sm" onclick={dismiss}>Not now</button>
				</div>
			</div>
			<button class="text-faint hover:text-ink" onclick={dismiss} aria-label="Dismiss">
				<Icon name="close" size={14} />
			</button>
		</div>
	</div>
{/if}