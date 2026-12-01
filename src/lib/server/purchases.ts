import type { RequestEvent } from '@sveltejs/kit';
import { getObject, putObject } from './r2';

/**
 * Server-side proof of payment. A release response from the E-WIN wallet
 * bridge is the only thing that can mint this receipt; the referral
 * commission endpoint then pays commissions strictly from receipts, so a
 * client cannot invent a purchase id and mint ₦1,250 credits.
 */
export type PurchaseReceipt = {
	quoteId: string;
	bookId: string;
	bookTitle: string;
	email: string;
	workspaceKey: string;
	amountKobo: number;
	currency: 'NGN';
	at: string;
};

const QUOTE = /^[A-Za-z0-9_-]{6,100}$/;

export async function writePurchaseReceipt(event: RequestEvent, receipt: PurchaseReceipt): Promise<boolean> {
	if (!QUOTE.test(receipt.quoteId)) return false;
	try {
		await putObject(
			event,
			`purchases/${receipt.quoteId}.json`,
			new TextEncoder().encode(JSON.stringify(receipt)),
			'application/json'
		);
		return true;
	} catch {
		return false;
	}
}

export async function readPurchaseReceipt(event: RequestEvent, quoteId: string): Promise<PurchaseReceipt | null> {
	if (!QUOTE.test(quoteId)) return null;
	try {
		const object = await getObject(event, `purchases/${quoteId}.json`);
		const parsed = JSON.parse(await new Response(object.body).text()) as PurchaseReceipt;
		return parsed?.quoteId === quoteId ? parsed : null;
	} catch {
		return null;
	}
}
