import type { AppState, Workspace } from './types';
import { defaultPreferences } from './preferences';
import { BOOK_PRICE_NAIRA } from './money';

export function uid(prefix = 'id') {
	return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * A brand-new account starts with a genuinely empty workspace — no sample
 * catalogue, no placeholder receipts, no demo collaborators. The studio
 * becomes real the moment the author creates their first book.
 */
function emptyWorkspace(): Workspace {
	return {
		id: uid('ws'),
		name: 'My studio',
		plan: 'per-book',
		seats: 5,
		seatsUsed: 1,
		price: BOOK_PRICE_NAIRA,
		currency: 'NGN',
		interval: 'book',
		renewal: 'per completed e-book',
		status: 'active',
		booksThisMonth: 0,
		wordsThisMonth: 0,
		providers: [
			{ id: 'agnes', name: 'AGNES', connected: true, models: ['agnes-prose'] },
			{ id: 'studio', name: 'Studio Engine', connected: true, models: ['studio-prose-1'] },
			{ id: 'openai', name: 'OpenAI', connected: false, models: ['gpt-4.1'] }
		]
	};
}

export function createEmptyState(): AppState {
	const now = new Date().toISOString();
	return {
		user: null,
		workspace: emptyWorkspace(),
		books: [],
		runs: [],
		activity: [],
		onboarded: false,
		createdAt: now,
		source: 'empty',
		preferences: defaultPreferences(),
		purchases: [],
		referral: { ewinUserId: '', code: '', downline: [], commissions: [], earnedKobo: 0 }
	};
}
