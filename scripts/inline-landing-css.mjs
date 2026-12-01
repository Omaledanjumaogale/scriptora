import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
const root = '.svelte-kit/cloudflare';
const file = join(root, 'index.html');
if (!existsSync(file)) { console.log('inline-landing-css: no index.html, skipped'); process.exit(0); }
let html = readFileSync(file, 'utf8');
if (html.includes('data-critical-css')) { console.log('inline-landing-css: already inlined'); process.exit(0); }
let inlined = 0;
html = html.replace(/<link href="(\.\/_app\/immutable\/assets\/[^"]+\.css)" rel="stylesheet">/g, (m, href) => {
  const path = join(root, href.replace(/^\.\//, ''));
  if (!existsSync(path)) return m;
  inlined++;
  return `<style data-critical-css>${readFileSync(path, 'utf8')}</style>`;
});
// fonts.css is tiny and render-critical; inline it too and keep the file for other routes.
html = html.replace(/<link rel="stylesheet" href="\/fonts\/fonts\.css" \/>/g, () => {
  const path = join(root, 'fonts', 'fonts.css');
  if (!existsSync(path)) return '<link rel="stylesheet" href="/fonts/fonts.css" />';
  inlined++;
  return `<style data-critical-css>${readFileSync(path, 'utf8')}</style>`;
});
writeFileSync(file, html);
console.log(`inline-landing-css: inlined ${inlined} stylesheet(s)`);