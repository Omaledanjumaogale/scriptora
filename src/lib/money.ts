/**
 * Scriptora money layer — Nigeria Naira only (NGN, ₦).
 *
 * The platform has one commercial unit: ₦5,000 per completed, downloadable
 * e-book (EPUB or print-ready PDF), debited from the reader's E-WIN central
 * wallet at export time. Drafting, editing and cover design are free.
 *
 * The E-WIN wallet bridge settles in kobo (1 ₦ = 100 kobo), so ledger values
 * are kobo integers and user-facing values are naira.
 */
export const NGN = 'NGN';
export const NAIRA_SIGN = '₦';

/** Price of one completed, downloadable e-book, in kobo (500,000 = ₦5,000). */
export const BOOK_PRICE_KOBO = 500_000;

/** Price of one completed, downloadable e-book, in naira. */
export const BOOK_PRICE_NAIRA = 5_000;

export const KOBO_PER_NAIRA = 100;

/**
 * Downline compensation: 25% of every ₦5,000 e-book payment is credited to the
 * E-WIN user who referred the buyer — continuously, for the life of the
 * account. 1,250 naira = 125,000 kobo.
 */
export const REFERRAL_RATE = 0.25;
export const REFERRAL_COMMISSION_KOBO = BOOK_PRICE_KOBO * REFERRAL_RATE;

/** Free preview: every reader may read the first three pages before paying. */
export const PREVIEW_PAGES = 3;

/** Format a naira amount: naira(5000) → "₦5,000". */
export function naira(amount: number, opts: { decimals?: boolean } = {}): string {
	const value = Number.isFinite(amount) ? amount : 0;
	const formatted = value.toLocaleString('en-NG', {
		minimumFractionDigits: opts.decimals ? 2 : 0,
		maximumFractionDigits: opts.decimals ? 2 : 0
	});
	return `${NAIRA_SIGN}${formatted}`;
}

/** Format a kobo ledger value as naira: nairaKobo(500000) → "₦5,000". */
export function nairaKobo(kobo: number): string {
	return naira(kobo / KOBO_PER_NAIRA);
}

/** Format an internal production cost (fractional naira). */
export function nairaCost(amount: number): string {
	return naira(amount, { decimals: true });
}
