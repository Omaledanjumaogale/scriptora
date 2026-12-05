import type { RequestEvent } from '@sveltejs/kit';
import { getObject, putObject } from './r2';
import { workspaceKeyFor } from './session';

/**
 * Email + password account directory (server-only, R2-backed).
 *
 * Password accounts keep working while Convex is unavailable because they live
 * entirely in R2 alongside purchases and referral ledgers. Passwords are never
 * stored: each credential object holds only a PBKDF2-SHA256 hash (100,000
 * iterations, 16-byte random salt, 32-byte key) and is compared in constant
 * time. The super-admin identity is still governed by SUPER_ADMIN_EMAIL; a
 * password account for that email is auto-provisioned from the deployment
 * secret on first sign-in.
 */

export type AccountRole = 'admin' | 'user';

export type AccountProfile = {
	email: string;
	name: string;
	role: AccountRole;
	provider: 'password' | 'google' | 'github' | 'hub';
	workspaceKey: string;
	referredBy?: string;
	createdAt: string;
	lastSeenAt?: string;
};

type CredentialRecord = {
	email: string;
	/** pbkdf2$<iterations>$<saltB64url>$<hashB64url> */
	hash: string;
	createdAt: string;
};

// Workers caps PBKDF2 at 100,000 iterations — the maximum available here.
const ITERATIONS = 100_000;
const INDEX_KEY = 'accounts/index.json';
const credKey = (email: string) => `accounts/cred/${email.trim().toLowerCase()}.json`;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validEmail(email: string): boolean {
	return EMAIL_RE.test(email.trim());
}

export function validPassword(password: string): boolean {
	return typeof password === 'string' && password.length >= 8 && password.length <= 200;
}

function b64url(bytes: Uint8Array): string {
	let binary = '';
	for (const byte of bytes) binary += String.fromCharCode(byte);
	return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromB64url(value: string): Uint8Array {
	const padded = value.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(value.length / 4) * 4, '=');
	const binary = atob(padded);
	return Uint8Array.from(binary, (c) => c.charCodeAt(0));
}

function constantTimeEqual(a: string, b: string): boolean {
	if (a.length !== b.length) return false;
	let mismatch = 0;
	for (let i = 0; i < a.length; i++) mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
	return mismatch === 0;
}

async function deriveHash(password: string, salt: Uint8Array, iterations: number): Promise<string> {
	const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
	const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations }, key, 256);
	return `pbkdf2$${iterations}$${b64url(salt)}$${b64url(new Uint8Array(bits))}`;
}

async function readIndex(event: RequestEvent): Promise<AccountProfile[]> {
	try {
		const object = await getObject(event, INDEX_KEY);
		const parsed = JSON.parse(await new Response(object.body).text()) as AccountProfile[];
		return Array.isArray(parsed) ? parsed : [];
	} catch {
		return [];
	}
}

async function writeIndex(event: RequestEvent, accounts: AccountProfile[]): Promise<void> {
	await putObject(event, INDEX_KEY, new TextEncoder().encode(JSON.stringify(accounts)), 'application/json');
}

export async function findAccount(event: RequestEvent, email: string): Promise<AccountProfile | null> {
	const needle = email.trim().toLowerCase();
	const accounts = await readIndex(event);
	return accounts.find((a) => a.email.toLowerCase() === needle) ?? null;
}

export async function listAccounts(event: RequestEvent): Promise<AccountProfile[]> {
	return (await readIndex(event)).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export async function touchAccount(
	event: RequestEvent,
	profile: Pick<AccountProfile, 'email' | 'name'> & { provider: AccountProfile['provider']; role?: AccountRole; referredBy?: string }
): Promise<AccountProfile> {
	const email = profile.email.trim().toLowerCase();
	const accounts = await readIndex(event);
	const existing = accounts.find((a) => a.email.toLowerCase() === email);
	const now = new Date().toISOString();
	if (existing) {
		existing.name = profile.name || existing.name;
		existing.lastSeenAt = now;
		if (profile.provider && existing.provider === 'password' && profile.provider !== 'password') {
			existing.provider = profile.provider;
		}
		await writeIndex(event, accounts);
		return existing;
	}
	const created: AccountProfile = {
		email,
		name: profile.name || email.split('@')[0],
		role: profile.role ?? 'user',
		provider: profile.provider,
		workspaceKey: await workspaceKeyFor(email),
		referredBy: profile.referredBy,
		createdAt: now,
		lastSeenAt: now
	};
	accounts.push(created);
	await writeIndex(event, accounts);
	return created;
}

export class AccountError extends Error {
	status: number;
	constructor(message: string, status: number) {
		super(message);
		this.status = status;
	}
}

export async function createPasswordAccount(
	event: RequestEvent,
	input: { name: string; email: string; password: string; referredBy?: string }
): Promise<AccountProfile> {
	const email = input.email.trim().toLowerCase();
	if (!validEmail(input.email)) throw new AccountError('Enter a valid email address.', 400);
	if (!validPassword(input.password)) throw new AccountError('Password must be at least 8 characters.', 400);
	if (await findAccount(event, email)) throw new AccountError('An account with this email already exists. Sign in instead.', 409);
	const salt = crypto.getRandomValues(new Uint8Array(16));
	const hash = await deriveHash(input.password, salt, ITERATIONS);
	const record: CredentialRecord = { email, hash, createdAt: new Date().toISOString() };
	await putObject(event, credKey(email), new TextEncoder().encode(JSON.stringify(record)), 'application/json');
	return await touchAccount(event, {
		email,
		name: input.name.trim().slice(0, 80),
		provider: 'password',
		referredBy: input.referredBy
	});
}

export async function verifyPasswordAccount(event: RequestEvent, email: string, password: string): Promise<boolean> {
	const check = await checkPasswordAccount(event, email, password);
	return check.ok;
}

/** Diagnostic variant: returns why a verification failed (never the secret). */
export async function checkPasswordAccount(
	event: RequestEvent,
	email: string,
	password: string
): Promise<{ ok: boolean; reason?: string }> {
	const needle = email.trim().toLowerCase();
	let record: CredentialRecord | null = null;
	try {
		const object = await getObject(event, credKey(needle));
		record = JSON.parse(await new Response(object.body).text()) as CredentialRecord;
	} catch {
		return { ok: false, reason: 'credential-record-missing' };
	}
	if (!record?.hash) return { ok: false, reason: 'credential-hash-empty' };
	const [, iterationText, saltText, expected] = record.hash.split('$');
	const iterations = Number(iterationText);
	if (!iterations || !saltText || !expected) return { ok: false, reason: 'credential-hash-malformed' };
	let computed: string;
	try {
		computed = await deriveHash(password, fromB64url(saltText), iterations);
	} catch (error) {
		return { ok: false, reason: `derive-failed: ${error instanceof Error ? error.message : 'unknown'}` };
	}
	// `computed` is the full `pbkdf2$<iter>$<salt>$<bits>` string — compare it
	// against the whole stored hash, not just the bits segment.
	return constantTimeEqual(computed, record.hash) ? { ok: true } : { ok: false, reason: 'mismatch' };
}
