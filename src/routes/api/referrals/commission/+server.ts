import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { readUser } from '$lib/server/session';
import { recordCommission, referralStorageReady } from '$lib/server/referrals';
import { readPurchaseReceipt } from '$lib/server/purchases';

/**
 * Called by the buyer's client immediately after a settled wallet charge.
 * The browser names neither the referrer nor the amount: the beneficiary is
 * resolved server-side from R2, and the amount comes from the payment receipt
 * the wallet release wrote. Without a receipt for this buyer there is no
 * commission — a forged quote id mints nothing.
 */
export const POST: RequestHandler = async (event) => {
	const user = await readUser(event);
	if (!user) return json({ error: 'sign in required' }, { status: 401 });
	if (!referralStorageReady(event)) return json({ ok: false, configured: false }, { status: 200 });
	const body = (await event.request.json().catch(() => ({}))) as { quoteId?: string };
	const quoteId = typeof body.quoteId === 'string' ? body.quoteId : '';
	if (!quoteId) return json({ error: 'quoteId required' }, { status: 400 });
	const receipt = await readPurchaseReceipt(event, quoteId);
	if (!receipt || receipt.email.trim().toLowerCase() !== user.email.trim().toLowerCase()) {
		return json({ error: 'no settled payment for this account and quote' }, { status: 403 });
	}
	const result = await recordCommission(
		event,
		{ workspaceKey: user.workspaceKey, email: user.email, name: user.name },
		{
			bookId: receipt.bookId,
			bookTitle: receipt.bookTitle || 'Untitled',
			quoteId: receipt.quoteId,
			amountKobo: receipt.amountKobo
		}
	);
	return json({ configured: true, ...result });
};
