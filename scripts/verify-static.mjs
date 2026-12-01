// Post-build gate: fails the build if the Cloudflare Pages output would still
// route page loads through the Worker, or if the offline shell is incomplete.
// Run after `npm run build`: node scripts/verify-static.mjs
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const dir = '.svelte-kit/cloudflare';
const fail = (message) => {
	console.error(`✗ ${message}`);
	process.exitCode = 1;
};
const pass = (message) => console.log(`✓ ${message}`);

if (!existsSync(dir)) fail('build output missing — run `npm run build` first');

// 1. _routes.json: only API routes may invoke the Worker.
const routes = JSON.parse(readFileSync(join(dir, '_routes.json'), 'utf8'));
const include = routes.include ?? [];
const exclude = routes.exclude ?? [];
const totalRules = include.length + exclude.length;
if (totalRules > 100) fail(`_routes.json has ${totalRules} rules (Cloudflare limit 100)`);
else pass(`_routes.json rule count ${totalRules} ≤ 100`);
if (include.length !== 1 || include[0] !== '/api/*') {
	fail(`include must be exactly ['/api/*'], got ${JSON.stringify(include)}`);
} else pass("Worker invoked only for include ['/api/*']");
const apiBlocked = exclude.some((rule) => rule === '/api/*' || rule.startsWith('/api/'));
if (apiBlocked) fail('an exclude rule shadows /api/* — auth and sync endpoints would miss the Worker');
else pass('no exclude rule shadows /api/*');

// 2. Prerendered shells exist for every public page.
const pages = [
	['index.html', 'landing'],
	['app.html', 'studio entry'],
	['login.html', 'login'],
	['onboarding.html', 'onboarding'],
	['admin.html', 'admin console'],
	['app/library.html', 'library'],
	['app/analytics.html', 'analytics'],
	['app/billing.html', 'billing'],
	['app/settings.html', 'settings'],
	['app/studio.html', 'agent studio'],
	['app/agents.html', 'agents'],
	['sitemap.xml', 'sitemap'],
	['404.html', 'SPA fallback'],
	['manifest.webmanifest', 'PWA manifest'],
	['sw.js', 'service worker'],
	['offline.html', 'offline fallback'],
	['robots.txt', 'robots']
];
for (const [file, label] of pages) {
	if (existsSync(join(dir, file))) pass(`static shell: ${label} (${file})`);
	else fail(`missing static shell for ${label}: ${file}`);
}

// 3. SPA fallback is a real HTML shell, not the adapter's plaintext note.
if (existsSync(join(dir, '404.html'))) {
	const html = readFileSync(join(dir, '404.html'), 'utf8');
	if (!html.includes('<script')) fail('404.html is not a hydrated SPA fallback');
	else pass('404.html is a hydrated SPA fallback (client router serves runtime routes)');
}

// 4. PWA icons.
for (const icon of ['icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png']) {
	if (existsSync(join(dir, icon))) pass(`PWA icon: ${icon}`);
	else fail(`missing PWA icon: ${icon}`);
}

// 5. Service worker never intercepts /api.
const sw = readFileSync(join(dir, 'sw.js'), 'utf8');
if (!sw.includes("pathname.startsWith('/api/')")) fail('sw.js does not bypass /api/*');
else pass('sw.js bypasses /api/* (auth, Convex sync, AGNES, R2 always live)');

// 6. iOS Add-to-Home-Screen: viewport-safe shell + a startup image per device.
const shell = readFileSync('src/app.html', 'utf8');
if (!shell.includes('viewport-fit=cover')) fail('app.html viewport is missing viewport-fit=cover (safe-area layout breaks on iPhone)');
else pass('viewport-fit=cover present for safe-area layout');
if (/user-scalable=no|maximum-scale=1/.test(shell)) fail('app.html disables zoom — accessibility failure on mobile');
else pass('pinch-zoom is not disabled');

const splashLinks = [...shell.matchAll(/apple-touch-startup-image[^>]+href="([^"]+)"/g)].map((m) => m[1]);
if (splashLinks.length < 19) fail(`only ${splashLinks.length} iOS startup images declared (expected ≥19 device profiles)`);
else pass(`iOS startup images: ${splashLinks.length} device profiles`);
for (const href of splashLinks) {
	const file = join('static', href.replace(/^\//, ''));
	if (!existsSync(file)) fail(`app.html references missing splash image: ${href}`);
}
pass('every declared splash image exists');

// 7. Manifest must be installable and standalone.
const manifest = JSON.parse(readFileSync(join(dir, 'manifest.webmanifest'), 'utf8'));
if (manifest.display !== 'standalone') fail('manifest display must be standalone');
else pass('manifest display: standalone');
const sizes = (manifest.icons ?? []).map((icon) => icon.sizes);
for (const size of ['192x192', '512x512']) {
	if (!sizes.includes(size)) fail(`manifest is missing a ${size} icon`);
}
if (!(manifest.icons ?? []).some((icon) => icon.purpose === 'maskable')) fail('manifest is missing a maskable icon');
else pass('manifest has 192/512 + maskable icons');

console.log(process.exitCode ? '\nverify-static: FAILED' : '\nverify-static: all checks passed');
