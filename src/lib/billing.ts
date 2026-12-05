import { BOOK_PRICE_KOBO, nairaKobo } from './money';

/**
 * Client orchestration for the ₦5,000-per-completed-e-book charge against the
 * E-WIN central wallet. The server holds the service key; the browser only
 * drives phases.
 *
 * There is no offline "demo" charge: a completed book is unlocked only after
 * the central wallet bridge confirms the debit, or when an operator explicitly
 * grants access. While the bridge is not yet provisioned the UI says so
 * plainly instead of pretending a payment happened.
 */
export type Charge = {
	mode: 'wallet' | 'admin';
	key: string;
	quoteId: string;
	amountKobo: number;
	balanceKobo: number;
};

export class PaymentUnavailableError extends Error {
	readonly code = 'payments_pending';
	constructor(message = 'E-WIN wallet payments are not provisioned yet.') {
		super(message);
		this.name = 'PaymentUnavailableError';
	}
}

export type WalletStatus = { configured: boolean; priceKobo: number; currency: 'NGN' };

function newKey(): string {
	return (crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`).replace(/[^A-Za-z0-9_-]/g, '');
}

async function call(body: Record<string, unknown>): Promise<Record<string, unknown>> {
	const res = await fetch('/api/wallet/ebook', {
		method: 'POST',
		credentials: 'same-origin',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify(body)
	});
	return (await res.json()) as Record<string, unknown>;
}

/** Whether the hub wallet bridge is provisioned for this deployment. */
export async function walletStatus(): Promise<WalletStatus> {
	try {
		const res = await fetch('/api/wallet/ebook', { credentials: 'same-origin' });
		if (!res.ok) return { configured: false, priceKobo: BOOK_PRICE_KOBO, currency: 'NGN' };
		const data = (await res.json()) as { configured?: boolean; priceKobo?: number };
		return { configured: data.configured === true, priceKobo: Number(data.priceKobo ?? BOOK_PRICE_KOBO), currency: 'NGN' };
	} catch {
		return { configured: false, priceKobo: BOOK_PRICE_KOBO, currency: 'NGN' };
	}
}

function insufficient(): Error {
	return new Error(
		`Your E-WIN central wallet balance is too low for this book (${nairaKobo(BOOK_PRICE_KOBO)}). Top up in the E-WIN hub and try again.`
	);
}

/** Quote + hold ₦5,000 for one complete e-book. Throws with a user message when blocked. */
export async function chargeEbook(bookId: string, bookTitle: string): Promise<Charge> {
	const key = newKey();
	const quote = await call({ phase: 'quote', key, bookId, bookTitle });
	if (quote.operatorPass === true) {
		// Super operator: exports are included with operator access.
		return { mode: 'admin', key, quoteId: 'operator-pass', amountKobo: 0, balanceKobo: 0 };
	}
	if (quote.configured === false) {
		throw new PaymentUnavailableError();
	}
	if (quote.ok !== true) {
		if (quote.insufficient) throw insufficient();
		throw new Error(`E-WIN wallet error: ${String(quote.error ?? 'quote failed')}`);
	}
	const quoteId = String(quote.quoteId ?? '');
	if (!quoteId) throw new Error('E-WIN wallet returned no quote id');
	const hold = await call({ phase: 'hold', key, quoteId });
	if (hold.ok !== true) {
		const message = String(hold.error ?? 'Wallet hold failed');
		if (/insufficient|balance|limit/i.test(message)) throw insufficient();
		throw new Error(`E-WIN wallet error: ${message}`);
	}
	return {
		mode: 'wallet',
		key,
		quoteId,
		amountKobo: Number(quote.totalKobo ?? BOOK_PRICE_KOBO),
		balanceKobo: Number(quote.balanceKobo ?? 0)
	};
}

/** Settle (or refund) a hold. Fire-and-forget friendly: never throws. */
export async function settleEbook(
	charge: Charge,
	action: 'release' | 'refund',
	meta?: { bookId: string; bookTitle: string }
): Promise<boolean> {
	if (!charge.quoteId || charge.mode === 'admin') return true;
	try {
		const result = await call({ phase: action, key: charge.key, quoteId: charge.quoteId, ...meta });
		return result.ok === true;
	} catch {
		return false;
	}
}
