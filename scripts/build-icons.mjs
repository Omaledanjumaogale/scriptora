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

// iOS startup images: brand splash at every device size Apple supports.
// Portrait pixel sizes Apple uses for startup images (CSS size × DPR).
const splashes = [
	['static/splash/splash-640x960.png', 640, 960],
	['static/splash/splash-640x1136.png', 640, 1136],
	['static/splash/splash-750x1334.png', 750, 1334],
	['static/splash/splash-1125x2436.png', 1125, 2436],
	['static/splash/splash-1242x2208.png', 1242, 2208],
	['static/splash/splash-1242x2688.png', 1242, 2688],
	['static/splash/splash-1170x2532.png', 1170, 2532],
	['static/splash/splash-1179x2556.png', 1179, 2556],
	['static/splash/splash-1206x2622.png', 1206, 2622],
	['static/splash/splash-1284x2778.png', 1284, 2778],
	['static/splash/splash-1290x2796.png', 1290, 2796],
	['static/splash/splash-1320x2868.png', 1320, 2868],
	['static/splash/splash-828x1792.png', 828, 1792],
	['static/splash/splash-1488x2266.png', 1488, 2266],
	['static/splash/splash-1536x2048.png', 1536, 2048],
	['static/splash/splash-1620x2160.png', 1620, 2160],
	['static/splash/splash-1640x2360.png', 1640, 2360],
	['static/splash/splash-1668x2388.png', 1668, 2388],
	['static/splash/splash-2048x2732.png', 2048, 2732]
];
const splashSvg = (w, h) =>
	Buffer.from(
		`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">` +
			`<rect width="${w}" height="${h}" fill="#080a0e"/>` +
			`<g transform="translate(${w / 2 - 48}, ${h / 2 - 120}) scale(1.5)">${source.toString().replace(/<svg[^>]*>|<\/svg>/g, '').replace(/<rect[^>]*\/>/, '')}</g>` +
			`<text x="${w / 2}" y="${h / 2 + 96}" text-anchor="middle" font-family="Georgia, serif" font-size="44" fill="#e0b872">Scriptora</text>` +
			`<text x="${w / 2}" y="${h / 2 + 130}" text-anchor="middle" font-family="Helvetica, sans-serif" font-size="19" fill="#5b636d">AI Publishing Studio · E-WIN</text>` +
			`</svg>`
	);
import { mkdirSync } from 'node:fs';
mkdirSync('static/splash', { recursive: true });
for (const [out, w, h] of splashes) {
	await sharp(splashSvg(w, h)).png({ compressionLevel: 9 }).toFile(out);
	console.log(`wrote ${out}`);
}
