import { studio } from './store.svelte';
import { chargeEbook, settleEbook } from './billing';

/**
 * The single purchase gate for a completed e-book.
 *
 * A reader may preview the first three pages for free. Unlocking the complete
 * book — full manuscript plus every download format — costs ₦5,000, debited
 * once from the E-WIN central wallet. The entitlement is written only after
 * the bridge confirms settlement, so a failed charge can never unlock a book.
 */
export async function unlockBook(bookId: string, bookTitle: string): Promise<void> {
	if (studio.isEntitled(bookId)) return;
	const charge = await chargeEbook(bookId, bookTitle);
	if (charge.mode === 'admin') {
		// Super operator: unlimited access — no debit, no referral commission.
		studio.recordPurchase(bookId, bookTitle, 'granted', 'operator-pass');
		studio.notify('Included with operator access — the complete book is unlocked.');
		return;
	}
	const settled = await settleEbook(charge, 'release', { bookId, bookTitle });
	if (!settled) {
		await settleEbook(charge, 'refund');
		throw new Error('The wallet could not settle this payment, so nothing was charged. Please retry.');
	}
	studio.recordPurchase(bookId, bookTitle, 'wallet', charge.quoteId);
	// Downline compensation is credited server-side, keyed on the quote id so a
	// retry can never pay a referrer twice.
	void fetch('/api/referrals/commission', {
		method: 'POST',
		credentials: 'same-origin',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ bookId, bookTitle, quoteId: charge.quoteId })
	}).catch(() => undefined);
	studio.notify('Book unlocked — the full manuscript and every download are now yours.');
}
