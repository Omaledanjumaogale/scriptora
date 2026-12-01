import type { RequestEvent } from '@sveltejs/kit';
import { getObject, putObject } from './r2';
import { runtimeEnv } from './env';
import { walletRequest } from './wallet';
import { REFERRAL_COMMISSION_KOBO, REFERRAL_RATE } from '$lib/money';

/**
 * Downline compensation ledger (server-only).
 *
 * The buyer's workspace key is linked to the referrer's code at sign-up. Every
 * settled ₦5,000 purchase appends a 25% (₦1,250) commission to the referrer's
 * ledger and asks the E-WIN wallet bridge to credit it. Objects live in R2 so
 * the programme keeps working while Convex is unavailable, and every write is
 * keyed on the payment quote id so retries can never double-credit.
 */

export type ReferralCodeRecord = {
	code: string;
	name: string;
	email: string;
	workspaceKey: string;
	ewinUserId: string;
	createdAt: string;
};

export type CommissionEntry = {
	id: string;
	from: string;
	bookTitle: string;
	amountKobo: number;
	rate: number;
	at: string;
	status: 'credited' | 'pending';
	creditId?: string;
	detail?: string;
	/** Buyer wallet the hub credits; kept so a pending credit can be retried. */
	target?: string;
};

export type ReferralLedger = { code: string; earnedKobo: number; entries: CommissionEntry[] };
export type DownlineEntry = { id: string; name: string; joinedAt: string; purchases: number; earnedKobo: number };
export type DownlineRecord = { code: string; members: DownlineEntry[] };

const CODE_RE = /^[A-Z0-9][A-Z0-9_-]{3,23}$/;

export function normaliseCode(value: string | null | undefined): string {
	return (value ?? '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 24);
}

export function validCode(value: string): boolean {
	return CODE_RE.test(value);
}

/** A stable, human-shareable code for an account (derived from its E-WIN id). */
export async function codeFor(email: string, ewinUserId: string, workspaceKey: string): Promise<string> {
	const seed = (ewinUserId || workspaceKey || email).replace(/[^A-Za-z0-9]/g, '').toUpperCase();
	if (seed.length >= 6) return seed.slice(0, 12);
	const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(email.trim().toLowerCase()));
	const hex = Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
	return `EW${hex.slice(0, 10).toUpperCase()}`;
}

async function readJson<T>(event: RequestEvent, key: string): Promise<T | null> {
	try {
		const object = await getObject(event, key);
		const text = await new Response(object.body).text();
		return JSON.parse(text) as T;
	} catch {
		return null;
	}
}

async function writeJson(event: RequestEvent, key: string, value: unknown): Promise<boolean> {
	try {
		const bytes = new TextEncoder().encode(JSON.stringify(value));
		await putObject(event, key, bytes, 'application/json');
		return true;
	} catch {
		return false;
	}
}

export function referralStorageReady(event: RequestEvent): boolean {
	const env = runtimeEnv(event);
	return Boolean(env.R2_ENDPOINT && env.R2_BUCKET && env.R2_ACCESS_KEY_ID && env.R2_SECRET_ACCESS_KEY);
}

/** Upsert this account's code index entry so others can attribute to it. */
export async function registerCode(event: RequestEvent, record: ReferralCodeRecord): Promise<boolean> {
	return writeJson(event, `referrals/codes/${record.code}.json`, record);
}

export async function lookupCode(event: RequestEvent, code: string): Promise<ReferralCodeRecord | null> {
	if (!validCode(code)) return null;
	return readJson<ReferralCodeRecord>(event, `referrals/codes/${code}.json`);
}

export type LinkReferralResult =
	| { ok: true }
	| { ok: false; reason: 'invalid' | 'self' | 'unknown' | 'storage' };

/** Link a buyer to a referrer; idempotent per buyer workspace key. */
export async function linkReferral(
	event: RequestEvent,
	buyer: { workspaceKey: string; email: string; name: string },
	code: string
): Promise<LinkReferralResult> {
	const clean = normaliseCode(code);
	if (!validCode(clean)) return { ok: false, reason: 'invalid' };
	const owner = await lookupCode(event, clean);
	if (!owner) return { ok: false, reason: 'unknown' };
	if (owner.workspaceKey === buyer.workspaceKey || owner.email.toLowerCase() === buyer.email.toLowerCase()) {
		return { ok: false, reason: 'self' };
	}
	const wrote = await writeJson(event, `referrals/links/${buyer.workspaceKey}.json`, {
		workspaceKey: buyer.workspaceKey,
		email: buyer.email,
		name: buyer.name,
		code: clean,
		at: new Date().toISOString()
	});
	if (!wrote) return { ok: false, reason: 'storage' };
	const downlineKey = `referrals/downline/${clean}.json`;
	const downline = (await readJson<DownlineRecord>(event, downlineKey)) ?? { code: clean, members: [] };
	if (!downline.members.some((m) => m.id === buyer.workspaceKey)) {
		downline.members.push({ id: buyer.workspaceKey, name: buyer.name, joinedAt: new Date().toISOString(), purchases: 0, earnedKobo: 0 });
		await writeJson(event, downlineKey, downline);
	}
	return { ok: true };
}

export async function referralLinkFor(event: RequestEvent, workspaceKey: string): Promise<string | null> {
	const link = await readJson<{ code?: string }>(event, `referrals/links/${workspaceKey}.json`);
	return link?.code ?? null;
}

export async function ledgerFor(event: RequestEvent, code: string): Promise<ReferralLedger> {
	return (await readJson<ReferralLedger>(event, `referrals/ledger/${code}.json`)) ?? { code, earnedKobo: 0, entries: [] };
}

/**
 * Retry commissions the hub had not settled yet — the wallet bridge may have
 * been unconfigured or briefly unavailable at purchase time. Credits are keyed
 * on the original quote id, so a retry can never double-credit.
 */
export async function settlePendingCommissions(event: RequestEvent, code: string): Promise<ReferralLedger> {
	const ledger = await ledgerFor(event, code);
	const pending = ledger.entries.filter((entry) => entry.status === 'pending').slice(0, 5);
	if (!pending.length) return ledger;
	const record = await readJson<ReferralCodeRecord>(event, `referrals/codes/${code}.json`);
	if (!record) return ledger;
	let changed = false;
	for (const entry of pending) {
		const credit = await walletRequest(event, 'credit', record.email, `referral:${entry.id}`, {
			target: entry.target ?? record.email,
			resultId: entry.id,
			amountKobo: entry.amountKobo
		});
		if (credit.ok) {
			entry.status = 'credited';
			entry.creditId = entry.id;
			delete entry.detail;
			changed = true;
		}
	}
	if (changed) {
		ledger.earnedKobo = ledger.entries.filter((entry) => entry.status === 'credited').reduce((sum, entry) => sum + entry.amountKobo, 0);
		await writeJson(event, `referrals/ledger/${code}.json`, ledger);
	}
	return ledger;
}

export async function downlineFor(event: RequestEvent, code: string): Promise<DownlineEntry[]> {
	return (await readJson<DownlineRecord>(event, `referrals/downline/${code}.json`))?.members ?? [];
}

/**
 * Append a 25% commission for a settled purchase, then ask the hub to credit
 * the referrer's wallet. Idempotent on the payment quote id.
 */
export async function recordCommission(
	event: RequestEvent,
	buyer: { workspaceKey: string; email: string; name: string },
	purchase: { bookId: string; bookTitle: string; quoteId: string; amountKobo: number }
): Promise<{ ok: boolean; commissionKobo: number; status?: CommissionEntry['status']; code?: string; error?: string }> {
	const code = await referralLinkFor(event, buyer.workspaceKey);
	if (!code) return { ok: false, commissionKobo: 0, error: 'buyer has no referrer' };
	const owner = await lookupCode(event, code);
	if (!owner) return { ok: false, commissionKobo: 0, error: 'referrer code not registered' };
	const amountKobo = purchase.amountKobo > 0 ? purchase.amountKobo : REFERRAL_COMMISSION_KOBO / REFERRAL_RATE;
	const commissionKobo = Math.round(amountKobo * REFERRAL_RATE);
	const ledger = await ledgerFor(event, code);
	if (ledger.entries.some((entry) => entry.id === purchase.quoteId)) {
		return { ok: true, commissionKobo, code, status: ledger.entries.find((e) => e.id === purchase.quoteId)?.status };
	}
	const credit = await walletRequest(event, 'credit', owner.email, `referral:${purchase.quoteId}`, {
		target: buyer.email,
		resultId: purchase.quoteId,
		amountKobo: commissionKobo
	});
	const entry: CommissionEntry = {
		id: purchase.quoteId,
		from: buyer.name || 'A referred author',
		bookTitle: purchase.bookTitle,
		amountKobo: commissionKobo,
		rate: REFERRAL_RATE,
		at: new Date().toISOString(),
		status: credit.ok ? 'credited' : 'pending',
		target: buyer.email,
		...(credit.ok ? { creditId: purchase.quoteId } : { detail: credit.error ?? 'awaiting wallet credit' })
	};
	ledger.entries.unshift(entry);
	ledger.earnedKobo = ledger.entries.filter((e) => e.status === 'credited').reduce((sum, e) => sum + e.amountKobo, 0);
	await writeJson(event, `referrals/ledger/${code}.json`, ledger);
	const downlineKey = `referrals/downline/${code}.json`;
	const downline = (await readJson<DownlineRecord>(event, downlineKey)) ?? { code, members: [] };
	const member = downline.members.find((m) => m.id === buyer.workspaceKey);
	if (member) {
		member.purchases += 1;
		member.earnedKobo += commissionKobo;
		await writeJson(event, downlineKey, downline);
	}
	return { ok: true, commissionKobo, code, status: entry.status };
}
