// Generates the PWA icon set (standard + maskable) from static/favicon.svg.
// Run once per design change: node scripts/build-icons.mjs
import sharp from 'sharp';
import { readFileSync } from 'node:fs';

const source = readFileSync('static/favicon.svg');

// Maskable icons need their content inside the central safe zone (~80%).
const maskableSvg = Buffer.from(
	`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">` +
		`<rect width="64" height="64" fill="#0a0c10"/>` +
		`<g transform="translate(8.32,8.32) scale(0.74)">${source.toString().replace(/<svg[^>]*>|<\/svg>/g, '').replace(/<rect[^>]*\/>/, '')}</g>` +
		`</svg>`
);

const targets = [
	['static/icons/icon-96.png', 96, source],
	['static/icons/icon-192.png', 192, source],
	['static/icons/icon-384.png', 384, source],
	['static/icons/icon-512.png', 512, source],
	['static/icons/icon-maskable-192.png', 192, maskableSvg],
	['static/icons/icon-maskable-512.png', 512, maskableSvg],
	['static/icons/apple-touch-icon.png', 180, source]
];

for (const [out, size, svg] of targets) {
	await sharp(svg, { density: 300 })
		.resize(size, size)
		.png({ compressionLevel: 9 })
		.toFile(out);
	console.log(`wrote ${out} (${size}x${size})`);
}
