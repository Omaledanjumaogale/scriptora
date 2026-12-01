import type { Preferences } from './types';

/**
 * Product preferences (spec: every subscriber can tune the studio to their own
 * workflow when the feature exists). Preferences live inside the workspace
 * state, so they follow the account across devices and installed PWAs.
 */
export function defaultPreferences(): Preferences {
	return {
		appearance: { accent: 'gold', density: 'comfortable', fontScale: 1, motion: 'full', glow: true },
		reading: { fontSize: 19, lineHeight: 1.75, theme: 'ink' },
		workflow: {
			genre: 'Literary Fiction',
			audience: 'General readers',
			targetWords: 70_000,
			chapters: 12,
			autonomy: 'supervised',
			coverPalette: 'midnight',
			language: 'English'
		},
		notifications: { push: false, email: true, product: true }
	};
}

/** Merge a stored (possibly older) preferences object over the defaults. */
export function resolvePreferences(input?: Partial<Preferences> | null): Preferences {
	const base = defaultPreferences();
	if (!input) return base;
	return {
		appearance: { ...base.appearance, ...(input.appearance ?? {}) },
		reading: { ...base.reading, ...(input.reading ?? {}) },
		workflow: { ...base.workflow, ...(input.workflow ?? {}) },
		notifications: { ...base.notifications, ...(input.notifications ?? {}) }
	};
}

const ACCENTS: Record<Preferences['appearance']['accent'], [string, string]> = {
	gold: ['#e0b872', '#b98f4a'],
	teal: ['#7dd3c0', '#4fa695'],
	violet: ['#a78bfa', '#7c5cf0'],
	rose: ['#f0a0a8', '#d1727c']
};

/**
 * Apply appearance + reading preferences to the document root. Client-only;
 * safe to call repeatedly. Reading typography is consumed by the preview
 * reader so the whole product honours one preference set.
 */
export function applyPreferences(prefs: Preferences): void {
	if (typeof document === 'undefined') return;
	const root = document.documentElement;
	const [accent, accentDeep] = ACCENTS[prefs.appearance.accent] ?? ACCENTS.gold;
	root.style.setProperty('--color-gold', accent);
	root.style.setProperty('--color-gold-deep', accentDeep);
	root.style.setProperty('--reader-font-size', `${prefs.reading.fontSize}px`);
	root.style.setProperty('--reader-line-height', String(prefs.reading.lineHeight));
	root.style.fontSize = `${Math.round(16 * prefs.appearance.fontScale)}px`;
	root.dataset.density = prefs.appearance.density;
	root.dataset.motion = prefs.appearance.motion;
	root.dataset.glow = prefs.appearance.glow ? 'on' : 'off';
	root.dataset.readingTheme = prefs.reading.theme;
}
