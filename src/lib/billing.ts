import { BOOK_PRICE_KOBO, nairaKobo } from './money';

/**
 * Client orchestration for the ₦5,000-per-completed-e-book charge against the
 * E-WIN central wallet. The server holds the service key; the browser only
 * drives phases.
 *
 * Modes:
 *  - 'wallet'  → central wallet configured: quote → hold → (caller exports)
 *                → settleEbook('release') on success / ('refund') on failure.
 *  - 'demo'    → wallet bridge not configured yet: export proceeds and the
 *                debit is recorded locally so the ledger stays honest.
 *  - 'blocked' → wallet configured and the user's central balance cannot
 *                cover ₦5,000: export refuses with a friendly message.
 */
export type ChargeMode = 'wallet' | 'demo' | 'blocked';
export type Charge = {
	mode: ChargeMode;
	key: string;
	quoteId?: string;
	amountKobo?: number;
	balanceKobo?: number;
};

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

/** Quote + hold ₦5,000 for one e-book export. Throws with a user message when blocked. */
export async function chargeEbook(bookId: string, bookTitle: string): Promise<Charge> {
	const key = newKey();
	const quote = await call({ phase: 'quote', key, bookId, bookTitle });
	if (quote.configured === false) {
		return { mode: 'demo', key };
	}
	if (quote.ok !== true) {
		const message = String(quote.error ?? 'Wallet quote failed');
		if (quote.insufficient) {
			throw new Error(
				`Your E-WIN central wallet balance is too low for this export (${nairaKobo(BOOK_PRICE_KOBO)} per e-book). Top up in the E-WIN hub and try again.`
			);
		}
		throw new Error(`E-WIN wallet error: ${message}`);
	}
	const quoteId = String(quote.quoteId ?? '');
	if (!quoteId) throw new Error('E-WIN wallet returned no quote id');
	const hold = await call({ phase: 'hold', key, quoteId });
	if (hold.ok !== true) {
		const message = String(hold.error ?? 'Wallet hold failed');
		if (/insufficient|balance|limit/i.test(message)) {
			throw new Error(
				`Your E-WIN central wallet balance is too low for this export (${nairaKobo(BOOK_PRICE_KOBO)} per e-book). Top up in the E-WIN hub and try again.`
			);
		}
		throw new Error(`E-WIN wallet error: ${message}`);
	}
	return { mode: 'wallet', key, quoteId, amountKobo: Number(quote.totalKobo ?? BOOK_PRICE_KOBO), balanceKobo: Number(quote.balanceKobo ?? 0) };
}

/** Settle (or refund) a hold. Fire-and-forget friendly: never throws. */
export async function settleEbook(charge: Charge, action: 'release' | 'refund'): Promise<boolean> {
	if (charge.mode !== 'wallet' || !charge.quoteId) return false;
	try {
		const result = await call({ phase: action, key: charge.key, quoteId: charge.quoteId });
		return result.ok === true;
	} catch {
		return false;
	}
}
