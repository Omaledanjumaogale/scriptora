import { browser } from '$app/environment';
import {
	analyzeCraft,
	countWords,
	generateChapterProse,
	generateChapters,
	generateConcept,
	generateCover,
	generateResearch,
	generateStoryBible,
	recountBook,
	defaultConfig,
	slugify
} from './engine';
import { createEmptyState, uid } from './initial-state';
import { applyPreferences, defaultPreferences, resolvePreferences } from './preferences';
import { BOOK_PRICE_KOBO, BOOK_PRICE_NAIRA, REFERRAL_COMMISSION_KOBO } from './money';
import type { Activity, AgentRun, AppState, Book, Chapter, Preferences, Purchase, User } from './types';

const KEY = 'scriptora.workspace.v1';

/** 'idle' = local-only (signed out or first run); 'live' = synced to the control plane. */
export type SyncStatus = 'idle' | 'connecting' | 'live' | 'saving' | 'offline';
export type LiveSession = {
	email: string;
	name: string;
	avatar?: string;
	provider: 'google' | 'github' | 'hub' | 'password';
	workspaceKey: string;
	/** E-WIN central identity subject when signed in through hub SSO. */
	hubSubject?: string;
	/** Server-verified: this signed-in email is the configured super admin. */
	isSuperAdmin?: boolean;
};

type BriefInput = {
	title: string;
	genre: string;
	audience: string;
	description: string;
	author: string;
	targetWords: number;
	chapters: number;
};

class StudioStore {
	state = $state<AppState>(createEmptyState());
	ready = $state(false);
	sidebarOpen = $state(false);
	commandOpen = $state(false);
	toast = $state<{ message: string; kind: 'success' | 'error' | 'info' } | null>(null);
	syncStatus = $state<SyncStatus>('idle');
	syncError = $state('');
	session = $state<LiveSession | null>(null);
	authResolved = $state(false);
	offlineDevice = $state(false);
	/** A newer service worker is installed and waiting; the user can reload. */
	updateReady = $state(false);

	private syncTimer: ReturnType<typeof setTimeout> | null = null;
	private suppressSync = false;
	private connectivityBound = false;
	private broadcast: BroadcastChannel | null = null;
	private lastFocusPull = 0;

	init() {
		if (!browser || this.ready) return;
		this.captureReferralFromUrl();
		try {
			const raw = localStorage.getItem(KEY);
			if (raw) this.state = this.hydrate(JSON.parse(raw) as AppState);
		} catch {
			/* corrupt cache — start from a clean, empty workspace */
			this.state = createEmptyState();
		}
		this.ready = true;
		this.applyPreferences();
		document.documentElement.classList.add('dark');
		this.bindConnectivity();
		this.bindRealtime();
		void this.bootstrapLive();
	}

	/**
	 * Forward-compatible hydration: older cached workspaces gain the newer
	 * collections (preferences, purchases, referral) without losing their data.
	 */
	private hydrate(state: AppState): AppState {
		return {
			...state,
			// The single ₦5,000-per-e-book plan is the only supported plan; a stale
			// stored workspace can still carry an old tier name, so it is normalised
			// here rather than rendered to the user.
			workspace: { ...state.workspace, plan: 'per-book' },
			preferences: resolvePreferences(state.preferences),
			purchases: Array.isArray(state.purchases) ? state.purchases : [],
			referral: state.referral ?? { ewinUserId: '', code: '', downline: [], commissions: [], earnedKobo: 0 }
		};
	}

	get preferences(): Preferences {
		return this.state.preferences ?? defaultPreferences();
	}

	/** Deep-patch preferences, persist, and apply them to the document root. */
	setPreferences(patch: Partial<Preferences>) {
		const current = this.preferences;
		this.state.preferences = resolvePreferences({
			appearance: { ...current.appearance, ...(patch.appearance ?? {}) },
			reading: { ...current.reading, ...(patch.reading ?? {}) },
			workflow: { ...current.workflow, ...(patch.workflow ?? {}) },
			notifications: { ...current.notifications, ...(patch.notifications ?? {}) }
		});
		this.applyPreferences();
		this.persist();
	}

	applyPreferences() {
		if (!browser) return;
		applyPreferences(this.preferences);
	}

	/**
	 * Real-time synchronization (spec §7): every signed-in tab or installed
	 * PWA window receives workspace changes instantly through a
	 * BroadcastChannel, and re-pulls the authoritative server state when the
	 * tab regains focus — so the account is one live surface across browsers,
	 * tabs and installed devices.
	 */
	private bindRealtime() {
		if (!browser || this.broadcast) return;
		try {
			this.broadcast = new BroadcastChannel('scriptora-sync');
			this.broadcast.onmessage = (event: MessageEvent) => {
				const data = event.data as { type?: string; state?: AppState; workspaceKey?: string };
				if (data.type !== 'state' || !data.state) return;
				// Account isolation: only accept broadcasts for this account.
				if (this.session?.workspaceKey && data.workspaceKey !== this.session.workspaceKey) return;
				this.suppressSync = true;
				this.state = data.state;
				this.suppressSync = false;
				this.saveLocal();
			};
		} catch {
			/* BroadcastChannel unsupported — sync still works per tab */
		}
		document.addEventListener('visibilitychange', () => {
			if (document.visibilityState === 'visible' && this.session) {
				const now = Date.now();
				if (now - this.lastFocusPull > 15_000) {
					this.lastFocusPull = now;
					void this.pullRemote();
				}
			}
		});
	}

	/** Connectivity: when the device comes back online, flush queued saves. */
	private bindConnectivity() {
		if (!browser || this.connectivityBound) return;
		this.connectivityBound = true;
		window.addEventListener('online', () => {
			this.offlineDevice = false;
			if (this.session) {
				this.syncStatus = 'connecting';
				void this.pullRemote();
			}
		});
		window.addEventListener('offline', () => {
			this.offlineDevice = true;
		});
	}

	private async bootstrapLive() {
		if (!browser) return;
		this.syncStatus = 'connecting';
		this.loadLocalAccount();
		try {
			const res = await fetch('/api/auth/session', { credentials: 'same-origin' });
			if (!res.ok) throw new Error('Session endpoint unavailable');
			const data = (await res.json()) as {
				authenticated: boolean;
				user?: { email: string; name: string; avatar?: string; provider: 'google' | 'github' | 'hub'; hubSubject?: string; workspaceKey: string };
				isSuperAdmin?: boolean;
			};
			if (!data.authenticated || !data.user) {
				this.syncStatus = 'idle';
				return;
			}
			this.session = { ...data.user, isSuperAdmin: data.isSuperAdmin === true };
			this.applySessionIdentity();
			await this.pullRemote();
			void this.linkCapturedReferral();
		} catch (error) {
			this.syncStatus = 'offline';
			this.syncError = error instanceof Error ? error.message : 'Live sync unavailable';
		} finally {
			this.authResolved = true;
		}
	}

	private applySessionIdentity() {
		if (!this.session) return;
		const initials =
			this.session.name
				.split(' ')
				.filter(Boolean)
				.map((part) => part[0])
				.join('')
				.slice(0, 2)
				.toUpperCase() || 'SC';
		const stableId = this.session.hubSubject || this.session.workspaceKey.replace(/^scriptora-/, '');
		this.state.user = {
			id: `ew-${stableId}`,
			name: this.session.name,
			email: this.session.email,
			role: 'owner',
			initials,
			avatarHue: 38
		};
		// Every account owns a referral identity on the central E-WIN platform.
		const referral = this.state.referral ?? { ewinUserId: '', code: '', downline: [], commissions: [], earnedKobo: 0 };
		this.state.referral = {
			...referral,
			ewinUserId: this.session.hubSubject || referral.ewinUserId || stableId.toUpperCase().slice(0, 10),
			code: referral.code || stableId.toUpperCase().slice(0, 10)
		};
	}

	private async pullRemote() {
		if (!browser || !this.session) return;
		this.syncStatus = 'connecting';
		try {
			const res = await fetch('/api/state', { credentials: 'same-origin' });
			const data = (await res.json()) as {
				mode: 'signed-out' | 'empty' | 'live' | 'offline';
				state?: AppState | null;
				workspaceKey?: string;
				updatedAt?: string;
				source?: 'live' | 'imported' | 'empty';
				error?: string;
			};
			if (data.mode === 'live' && data.state) {
				this.suppressSync = true;
				this.state = this.hydrate({
					...data.state,
					user: this.state.user,
					preferences: data.state.preferences ?? this.state.preferences,
					syncKey: data.workspaceKey,
					source: 'live',
					updatedAt: data.updatedAt ?? data.state.updatedAt
				});
				this.suppressSync = false;
				this.applyPreferences();
				this.syncStatus = 'live';
				this.syncError = '';
				this.saveLocal();
				return;
			}
			if (data.mode === 'empty' && data.workspaceKey) {
				// First sign-in for this account: publish the genuinely empty
				// workspace so every device starts from the same clean slate.
				this.state.syncKey = data.workspaceKey;
				this.state.source = 'empty';
				this.state.updatedAt = new Date().toISOString();
				await this.pushRemote('empty');
				return;
			}
			// Any non-live answer (offline, or a workspace key we could not
			// publish) leaves the UI offline with the reason attached.
			this.syncStatus = 'offline';
			this.syncError = data.error ?? '';
		} catch (error) {
			this.syncStatus = 'offline';
			this.syncError = error instanceof Error ? error.message : 'Live sync unavailable';
		}
	}

	private async pushRemote(source: 'live' | 'imported' | 'empty' = 'live') {
		if (!browser || !this.session) return;
		this.syncStatus = 'saving';
		try {
			const res = await fetch('/api/state', {
				method: 'POST',
				credentials: 'same-origin',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ state: this.state, source: this.session ? source : 'empty' })
			});
			const data = (await res.json()) as { ok?: boolean; error?: string; fallback?: boolean };
			if (!res.ok || data.fallback || !data.ok) {
				this.syncStatus = 'offline';
				this.syncError = data.error ?? 'Live save failed';
				return;
			}
			this.state.source = source;
			this.state.syncKey = this.session.workspaceKey;
			this.state.updatedAt = new Date().toISOString();
			this.syncStatus = 'live';
			this.syncError = '';
		} catch (error) {
			this.syncStatus = 'offline';
			this.syncError = error instanceof Error ? error.message : 'Live save failed';
		}
	}

	private queueRemoteSync() {
		if (!browser || !this.session || this.suppressSync) return;
		if (this.syncTimer) clearTimeout(this.syncTimer);
		this.syncTimer = setTimeout(() => {
			this.syncTimer = null;
			void this.pushRemote('live');
		}, 1100);
	}

	/**
	 * Account-scoped offline cache. Each signed-in workspace gets its own
	 * storage key so one account's cached data is never rendered for another
	 * account on a shared device (PWA security rule); the bare key holds only
	 * the empty signed-out shell — never another account's manuscripts.
	 */
	private accountKey(): string {
		return this.session?.workspaceKey ? `${KEY}::${this.session.workspaceKey}` : KEY;
	}

	private saveLocal() {
		if (!browser) return;
		try {
			localStorage.setItem(this.accountKey(), JSON.stringify(this.state));
		} catch {
			/* storage full or blocked */
		}
	}

	private loadLocalAccount() {
		if (!browser) return;
		try {
			const raw = localStorage.getItem(this.accountKey());
			if (raw) this.state = JSON.parse(raw) as AppState;
		} catch {
			/* fall back to whatever is already loaded */
		}
	}

	persist() {
		this.saveLocal();
		this.queueRemoteSync();
		this.broadcastState();
	}

	private broadcastState() {
		if (!this.broadcast || !browser) return;
		try {
			this.broadcast.postMessage({
				type: 'state',
				state: JSON.parse(JSON.stringify(this.state)) as AppState,
				workspaceKey: this.session?.workspaceKey
			});
		} catch {
			/* structured-clone failure — ignore */
		}
	}

	/** Activate the waiting service worker and reload into the new version. */
	applyUpdate() {
		if (!browser) return;
		this.updateReady = false;
		navigator.serviceWorker?.controller?.postMessage({ type: 'SKIP_WAITING' });
		navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
	}

	get user() {
		return this.state.user;
	}
	get authed() {
		return Boolean(this.state.user);
	}
	get hasAccess() {
		return Boolean(this.state.user) && this.state.onboarded && this.state.workspace.status === 'active';
	}
	get books() {
		return this.state.books;
	}
	get activeBooks() {
		return this.state.books.filter((b) => b.status !== 'archived');
	}
	get runs() {
		return this.state.runs;
	}
	get activity() {
		return [...this.state.activity].sort((a, b) => (a.at < b.at ? 1 : -1));
	}
	get totalWords() {
		return this.state.books.reduce((sum, b) => sum + b.wordCount, 0);
	}
	get liveRuns() {
		return this.state.runs.filter((r) => r.status === 'running' || r.status === 'queued');
	}

	book(id: string) {
		return this.state.books.find((b) => b.id === id);
	}

	/**
	 * Local identity fallback for the offline shell. Real sign-in always
	 * arrives through OAuth or E-WIN hub SSO and is verified server-side; this
	 * helper never fabricates a sample catalogue or a company name.
	 */
	login(email: string, name?: string) {
		this.init();
		const derived = name?.trim() || email.split('@')[0].replace(/[._-]/g, ' ');
		const display = derived
			.split(' ')
			.filter(Boolean)
			.map((part) => part[0].toUpperCase() + part.slice(1))
			.join(' ');
		const user: User = this.state.user ?? {
			id: `ew-${email.split('@')[0]}`,
			name: display || 'Author',
			email,
			role: 'owner',
			initials:
				(display || 'A')
					.split(' ')
					.map((part) => part[0])
					.join('')
					.slice(0, 2)
					.toUpperCase() || 'SC',
			avatarHue: 38
		};
		this.state.user = user;
		if (this.state.workspace.name === 'My studio') {
			this.state.workspace.name = `${user.name.split(' ')[0]}'s studio`;
		}
		this.addActivity({ kind: 'member', title: 'Signed in', detail: `${user.email} opened the studio` });
		this.persist();
	}

	logout() {
		if (browser) {
			void fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' }).catch(() => undefined);
			// PWA security rule: clear this account's offline cache on logout so
			// another account on a shared device can never see it.
			try {
				localStorage.removeItem(this.accountKey());
				navigator.serviceWorker?.controller?.postMessage({ type: 'CLEAR_ACCOUNT_CACHES' });
			} catch {
				/* best effort */
			}
		}
		this.broadcast?.close();
		this.broadcast = null;
		this.session = null;
		this.syncStatus = 'idle';
		this.offlineDevice = false;
		// Never leave one account's workspace in memory for the next visitor.
		this.state = createEmptyState();
		this.ready = true;
		this.persist();
	}

	activatePlan(email: string, company: string) {
		this.state.onboarded = true;
		this.state.workspace.status = 'active';
		if (company.trim()) this.state.workspace.name = company.trim();
		this.state.workspace.plan = 'per-book';
		this.state.workspace.currency = 'NGN';
		this.state.workspace.price = BOOK_PRICE_NAIRA;
		this.state.workspace.interval = 'book';
		this.addActivity({
			kind: 'billing',
			title: 'Workspace activated',
			detail: `Pay-per-book billing connected to the E-WIN central wallet · ${email}`
		});
		this.persist();
	}

	/** True when this account has paid for (or been granted) this book. */
	isEntitled(bookId: string): boolean {
		return (this.state.purchases ?? []).some((purchase) => purchase.bookId === bookId);
	}

	entitlement(bookId: string): Purchase | undefined {
		return (this.state.purchases ?? []).find((purchase) => purchase.bookId === bookId);
	}

	/**
	 * Record a settled e-book payment. The entitlement is what unlocks the
	 * full manuscript and every download format; it is only written after the
	 * E-WIN central wallet confirms the debit (or an operator grants it).
	 */
	recordPurchase(bookId: string, bookTitle: string, mode: 'wallet' | 'admin', reference?: string) {
		const now = new Date().toISOString();
		const purchase: Purchase = {
			bookId,
			bookTitle,
			// An operator pass never moves money: the receipt records a zero amount.
			amountKobo: mode === 'admin' ? 0 : BOOK_PRICE_KOBO,
			currency: 'NGN',
			at: now,
			mode,
			...(reference ? { quoteId: reference, receipt: mode === 'admin' ? 'operator-pass' : reference } : {})
		};
		const purchases = (this.state.purchases ?? []).filter((p) => p.bookId !== bookId);
		purchases.unshift(purchase);
		this.state.purchases = purchases;
		this.addActivity({
			kind: 'billing',
			title: mode === 'wallet' ? 'E-book unlocked' : 'E-book access granted',
			detail:
				mode === 'wallet'
					? `₦5,000 debited from your E-WIN central wallet — ${bookTitle}`
					: `Complimentary access granted by the studio operator — ${bookTitle}`,
			bookId
		});
		this.persist();
	}

	/** RFC 4122-safe referral code shown in the UI. */
	get referral() {
		return this.state.referral ?? { ewinUserId: '', code: '', downline: [], commissions: [], earnedKobo: 0 };
	}

	/** Remember an invite code from /login?ref=CODE before the OAuth round-trip. */
	private captureReferralFromUrl() {
		if (!browser) return;
		try {
			const ref = new URL(window.location.href).searchParams.get('ref');
			if (ref) localStorage.setItem('scriptora.ref', ref.trim().toUpperCase().slice(0, 24));
		} catch {
			/* malformed URL — nothing to capture */
		}
	}

	/**
	 * Bind this account to the inviter exactly once. The server resolves the
	 * code, writes the downline link in R2 and never trusts a beneficiary
	 * named by this browser.
	 */
	private async linkCapturedReferral() {
		if (!browser || !this.session) return;
		let code: string | null = null;
		try {
			code = localStorage.getItem('scriptora.ref');
		} catch {
			return;
		}
		if (!code || this.referral.referredBy) return;
		try {
			const res = await fetch('/api/referrals/link', {
				method: 'POST',
				credentials: 'same-origin',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ code })
			});
			if (res.ok) {
				this.state.referral = { ...this.referral, referredBy: code };
				this.saveLocal();
				localStorage.removeItem('scriptora.ref');
			} else if (res.status === 404 || res.status === 400) {
				localStorage.removeItem('scriptora.ref');
			}
		} catch {
			/* offline — retried on the next boot */
		}
	}

	/** Attach the referral code captured at sign-up (validated server-side). */
	setReferredBy(code: string) {
		const clean = code.trim().toUpperCase();
		if (!clean || clean === this.referral.code) return;
		this.state.referral = { ...this.referral, referredBy: clean };
		this.persist();
	}

	/**
	 * Pull the authoritative downline + commission ledger from the server.
	 * Works while Convex is unavailable because the ledger lives in R2.
	 */
	async refreshReferrals(): Promise<void> {
		if (!browser || !this.session) return;
		try {
			const res = await fetch('/api/referrals', { credentials: 'same-origin' });
			if (!res.ok) return;
			const data = (await res.json()) as {
				code?: string;
				ewinUserId?: string;
				downline?: AppState['referral'] extends undefined ? never : NonNullable<AppState['referral']>['downline'];
				commissions?: NonNullable<AppState['referral']>['commissions'];
				earnedKobo?: number;
			};
			if (!data.code) return;
			this.state.referral = {
				...this.referral,
				code: data.code,
				ewinUserId: data.ewinUserId ?? this.referral.ewinUserId,
				downline: data.downline ?? this.referral.downline,
				commissions: data.commissions ?? this.referral.commissions,
				earnedKobo: data.earnedKobo ?? this.referral.earnedKobo
			};
			this.saveLocal();
		} catch {
			/* offline: keep the cached ledger */
		}
	}

	newBook(brief: BriefInput): Book {
		const concept = generateConcept({
			title: brief.title,
			genre: brief.genre,
			audience: brief.audience,
			description: brief.description,
			author: brief.author
		});
		const book: Book = {
			id: uid('book'),
			title: brief.title || concept.title,
			subtitle: concept.subtitle,
			author: brief.author || this.state.user?.name || 'Independent author',
			genre: brief.genre,
			audience: brief.audience,
			language: 'English',
			description: brief.description || concept.description,
			logline: concept.logline,
			premise: concept.premise,
			themes: concept.themes,
			hooks: concept.hooks,
			usps: concept.usps,
			keywords: concept.keywords,
			status: 'active',
			stage: 'blueprint',
			targetWords: brief.targetWords,
			wordCount: 0,
			quality: 86,
			progress: 16,
			series: '',
			volume: 1,
			isbn: '',
			trimSize: '6 × 9 in',
			createdAt: new Date().toISOString(),
			updatedAt: new Date().toISOString(),
			cover: generateCover({ title: brief.title || concept.title, subtitle: concept.subtitle, author: brief.author, genre: brief.genre }),
			bible: generateStoryBible(brief.title || concept.title, brief.genre),
			research: {} as Book['research'],
			craft: {} as Book['craft'],
			chapters: [],
			config: defaultConfig()
		};
		book.chapters = generateChapters(book, brief.chapters);
		book.research = generateResearch(book);
		book.craft = analyzeCraft(book);
		this.state.books.unshift(book);
		this.state.workspace.booksThisMonth += 1;
		this.addActivity({
			kind: 'draft',
			title: 'New book blueprint created',
			detail: `${book.title} · ${book.chapters.length} chapters planned`,
			bookId: book.id
		});
		this.persist();
		return book;
	}

	updateBook(id: string, patch: Partial<Book>) {
		const book = this.book(id);
		if (!book) return;
		Object.assign(book, patch);
		book.updatedAt = new Date().toISOString();
		recountBook(book);
		this.persist();
	}

	deleteBook(id: string) {
		const book = this.book(id);
		if (!book) return;
		this.state.books = this.state.books.filter((b) => b.id !== id);
		this.addActivity({ kind: 'edit', title: 'Book archived', detail: book.title });
		this.persist();
	}

	saveChapter(bookId: string, chapterId: string, content: string) {
		const book = this.book(bookId);
		const chapter = book?.chapters.find((c) => c.id === chapterId);
		if (!book || !chapter) return;
		chapter.content = content;
		chapter.wordCount = countWords(content);
		chapter.updatedAt = new Date().toISOString();
		if (chapter.status === 'planned') chapter.status = 'drafting';
		book.updatedAt = new Date().toISOString();
		book.stage = book.stage === 'outline' || book.stage === 'blueprint' ? 'drafting' : book.stage;
		recountBook(book);
		this.persist();
	}

	draftChapter(bookId: string, chapterId: string) {
		const book = this.book(bookId);
		const chapter = book?.chapters.find((c) => c.id === chapterId);
		if (!book || !chapter) return;
		chapter.content = generateChapterProse(book, chapter);
		chapter.wordCount = countWords(chapter.content);
		chapter.status = 'drafted';
		chapter.scenes = chapter.scenes.map((s) => ({ ...s, status: 'drafted' }));
		chapter.updatedAt = new Date().toISOString();
		book.stage = book.stage === 'concept' || book.stage === 'blueprint' || book.stage === 'outline' ? 'drafting' : book.stage;
		book.updatedAt = new Date().toISOString();
		book.craft = analyzeCraft(book);
		recountBook(book);
		this.addActivity({
			kind: 'draft',
			title: `Chapter ${chapter.number} drafted`,
			detail: `${chapter.title} · ${chapter.wordCount.toLocaleString()} words`,
			bookId
		});
		this.persist();
	}

	approveChapter(bookId: string, chapterId: string) {
		const book = this.book(bookId);
		const chapter = book?.chapters.find((c) => c.id === chapterId);
		if (!book || !chapter) return;
		chapter.status = 'approved';
		chapter.updatedAt = new Date().toISOString();
		book.stage = book.stage === 'drafting' ? 'editing' : book.stage;
		recountBook(book);
		this.persist();
	}

	regenerateBible(bookId: string) {
		const book = this.book(bookId);
		if (!book) return;
		book.bible = generateStoryBible(book.title + Date.now().toString(36), book.genre);
		book.updatedAt = new Date().toISOString();
		this.addActivity({ kind: 'agent', title: 'Story bible regenerated', detail: `${book.bible.characters.length} characters, ${book.bible.canon.length} canon rules`, bookId });
		this.persist();
	}

	regenerateResearch(bookId: string) {
		const book = this.book(bookId);
		if (!book) return;
		book.research = generateResearch(book);
		this.persist();
	}

	regenerateCraft(bookId: string) {
		const book = this.book(bookId);
		if (!book) return;
		book.craft = analyzeCraft(book);
		this.persist();
	}

	regenerateCover(bookId: string, style?: Partial<Book['cover']>) {
		const book = this.book(bookId);
		if (!book) return;
		book.cover = generateCover(book, style);
		this.persist();
	}

	setCover(bookId: string, patch: Partial<Book['cover']>) {
		const book = this.book(bookId);
		if (!book) return;
		book.cover = { ...book.cover, ...patch, updatedAt: new Date().toISOString() };
		this.persist();
	}

	addRun(run: AgentRun) {
		this.state.runs.unshift(run);
		this.persist();
	}

	updateRun(id: string, patch: Partial<AgentRun>) {
		const run = this.state.runs.find((r) => r.id === id);
		if (!run) return;
		Object.assign(run, patch);
		this.persist();
	}

	addActivity(activity: Omit<Activity, 'id' | 'at'> & { at?: string }) {
		this.state.activity.unshift({
			id: uid('act'),
			at: activity.at ?? new Date().toISOString(),
			...activity
		});
		if (this.state.activity.length > 80) this.state.activity.length = 80;
	}

	appendLog(runId: string, message: string, level: AgentRun['logs'][number]['level'] = 'info') {
		const run = this.state.runs.find((r) => r.id === runId);
		if (!run) return;
		run.logs.push({ t: new Date().toISOString(), level, message });
	}

	notify(message: string, kind: 'success' | 'error' | 'info' = 'success') {
		this.toast = { message, kind };
		if (browser) {
			setTimeout(() => {
				if (this.toast?.message === message) this.toast = null;
			}, 3600);
		}
	}

	inviteMember(name: string, email: string, role: string) {
		this.state.workspace.seatsUsed = Math.min(this.state.workspace.seats, this.state.workspace.seatsUsed + 1);
		this.addActivity({ kind: 'member', title: `${name || email} invited`, detail: `Role: ${role}` });
		this.persist();
	}

	bookSlug(book: Book) {
		return book.id || slugify(book.title);
	}
}

export const studio = new StudioStore();
