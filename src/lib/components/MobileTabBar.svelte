<script lang="ts">
import { page } from '$app/state';
import { goto } from '$app/navigation';
import Icon from './Icon.svelte';

/**
 * Native-app navigation for phones: a fixed, thumb-reachable tab bar with a
 * central compose action. It only exists below the lg breakpoint; tablets and
 * desktops keep the sidebar.
 */
const tabs = [
	{ href: '/app', label: 'Home', icon: 'home', exact: true },
	{ href: '/app/library', label: 'Library', icon: 'library' },
	{ href: '/app/billing', label: 'Plan', icon: 'wallet' },
	{ href: '/app/settings', label: 'Account', icon: 'settings' }
];

const active = (href: string, exact?: boolean) =>
	exact ? page.url.pathname === href : page.url.pathname === href || page.url.pathname.startsWith(`${href}/`);

function go(href: string) {
	if (page.url.pathname === href) return;
	goto(href);
}
</script>

<nav
	class="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-canvas-2/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden"
	aria-label="Primary"
>
	<div class="mx-auto grid max-w-[520px] grid-cols-5 items-end px-2 pt-1.5">
		{#each tabs.slice(0, 2) as tab}
			<button
				class="mobile-tab group flex min-h-[48px] flex-col items-center gap-1 rounded-lg py-1.5 text-[0.78rem] transition {active(tab.href, tab.exact) ? 'text-gold' : 'text-faint'}"
				onclick={() => go(tab.href)}
				aria-current={active(tab.href, tab.exact) ? 'page' : undefined}
			>
				<span class="relative flex h-7 w-9 items-center justify-center rounded-lg">
					{#if active(tab.href, tab.exact)}<span class="absolute inset-0 rounded-lg bg-gold/12"></span>{/if}
					<Icon name={tab.icon} size={19} />
				</span>
				<span class="font-medium">{tab.label}</span>
			</button>
		{/each}

		<div class="flex justify-center">
			<button
				class="btn btn-primary -mt-5 h-12 w-12 !rounded-2xl !p-0 shadow-[0_10px_24px_-8px_rgba(224,184,114,.65)]"
				onclick={() => goto('/app/library?new=1')}
				aria-label="Create a new book"
			>
				<Icon name="plus" size={22} />
			</button>
		</div>

		{#each tabs.slice(2) as tab}
			<button
				class="mobile-tab group flex min-h-[48px] flex-col items-center gap-1 rounded-lg py-1.5 text-[0.78rem] transition {active(tab.href) ? 'text-gold' : 'text-faint'}"
				onclick={() => go(tab.href)}
				aria-current={active(tab.href) ? 'page' : undefined}
			>
				<span class="relative flex h-7 w-9 items-center justify-center rounded-lg">
					{#if active(tab.href)}<span class="absolute inset-0 rounded-lg bg-gold/12"></span>{/if}
					<Icon name={tab.icon} size={19} />
				</span>
				<span class="font-medium">{tab.label}</span>
			</button>
		{/each}
	</div>
</nav>