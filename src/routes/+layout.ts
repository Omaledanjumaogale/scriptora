// Prerender every page as a static HTML shell. Live data is pulled after
// hydration through `/api/*` endpoints, so the Worker is never needed for a
// page load — see scripts/verify-static.mjs and the adapter config in
// svelte.config.js.
export const prerender = true;
