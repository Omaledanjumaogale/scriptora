import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { readAdmin, readUser } from '$lib/server/session';
import { EBOOK_EXPORT_ACTION, walletConfigured, walletRequest } from '$lib/server/wallet';
import { writePurchaseReceipt } from '$lib/server/purchases';
import { BOOK_PRICE_KOBO } from '$lib/money';

type Body = {
	phase?: 'quote' | 'hold' | 'release' | 'refund';
	key?: string;
	bookId?: string;
	bookTitle?: string;
	quoteId?: string;
};

/** Deployment-level payment capability, used by the paywall UI. */
export const GET: RequestHandler = async (event) => {
	const user = await readUser(event);
	return json({
		configured: walletConfigured(event),
		priceKobo: BOOK_PRICE_KOBO,
		currency: 'NGN',
		authenticated: Boolean(user),
		actionKey: EBOOK_EXPORT_ACTION
	});
};

/**
 * E-WIN central wallet charge for one completed, downloadable e-book (₦5,000
 * = 500,000 kobo, NGN-only). Phases follow the bridge contract:
 *
 *  quote   → validates the user's central balance and reserves nothing;
 *            returns { quoteId, totalKobo, balanceKobo }
 *  hold    → reserves the quoted amount against the quoteId
 *  release → settles the hold (called once the payment is confirmed)
 *  refund  → releases the hold back (called if unlocking failed)
 *
 * `key` is a client-generated idempotency key (UUID) covering the whole
 * attempt: quote/hold/release/refund keys derive from it, so a retried
 * release can never double-settle.
 */
export const POST: RequestHandler = async (event) => {
	const user = await readUser(event);
	if (!user) return json({ error: 'sign in required' }, { status: 401 });
	let body: Body;
	try {
		body = (await event.request.json()) as Body;
	} catch {
		return json({ error: 'invalid json' }, { status: 400 });
	}
	const phase = body.phase;
	// RBAC: the super operator has unlimited access — exports are included,
	// no wallet quote/hold/settle cycle, and no receipt is needed.
	const operator = await readAdmin(event);
	if (operator && user.email.trim().toLowerCase() === operator.email.trim().toLowerCase()) {
		return json({ configured: true, ok: true, phase, operatorPass: true });
	}
	const key = typeof body.key === 'string' ? body.key.slice(0, 100) : '';
	if (!phase || !/^[A-Za-z0-9_-]{8,100}$/.test(key)) {
		return json({ error: 'phase and a valid key are required' }, { status: 400 });
	}
	if (!walletConfigured(event)) {
		return json({ configured: false, phase });
	}
	if (phase === 'quote') {
		if (!body.bookId || !/^[A-Za-z0-9_-]{4,80}$/.test(body.bookId)) {
			return json({ error: 'bookId required' }, { status: 400 });
		}
		const result = await walletRequest(event, 'quote', user.email, `quote:${key}`, {
			actionKey: EBOOK_EXPORT_ACTION,
			target: body.bookId,
			// The catalogue price is fixed in naira; the hub charges exactly this.
			amountKobo: BOOK_PRICE_KOBO
		});
		if (!result.ok) {
			const message = result.error ?? 'wallet quote failed';
			return json({ configured: true, ok: false, phase, error: message, insufficient: /balance|insufficient|limit/i.test(message) }, { status: 200 });
		}
		const detail = (result.detail ?? {}) as { quoteId?: string; totalKobo?: number; balanceKobo?: number };
		if (typeof detail.totalKobo === 'number' && detail.totalKobo !== BOOK_PRICE_KOBO) {
			return json({
				configured: true,
				ok: false,
				phase,
				error: `wallet catalogue mismatch: quoted ${detail.totalKobo} kobo, expected ${BOOK_PRICE_KOBO} kobo for one e-book`
			});
		}
		return json({
			configured: true,
			ok: true,
			phase,
			quoteId: detail.quoteId,
			totalKobo: detail.totalKobo,
			balanceKobo: detail.balanceKobo,
			actionKey: EBOOK_EXPORT_ACTION
		});
	}
	if (!body.quoteId || typeof body.quoteId !== 'string' || body.quoteId.length < 8) {
		return json({ error: 'quoteId required' }, { status: 400 });
	}
	const result = await walletRequest(event, phase, user.email, `${phase}:${key}`, { quoteId: body.quoteId });
	if (!result.ok) {
		return json({ configured: true, ok: false, phase, error: result.error ?? `wallet ${phase} failed` }, { status: 200 });
	}
	// A settled release is the proof of payment. Persist it so commission
	// payouts can never be triggered by a client-invented quote id.
	const receipt = phase === 'release'
		? await writePurchaseReceipt(event, {
				quoteId: body.quoteId,
				bookId: String(body.bookId ?? ''),
				bookTitle: String(body.bookTitle ?? 'Untitled'),
				email: user.email,
				workspaceKey: user.workspaceKey,
				amountKobo: BOOK_PRICE_KOBO,
				currency: 'NGN',
				at: new Date().toISOString()
			})
		: null;
	return json({ configured: true, ok: true, phase, receipt, detail: result.detail });
};
