export type Role = 'owner' | 'editor' | 'author' | 'viewer';

export interface User {
	id: string;
	name: string;
	email: string;
	role: Role;
	initials: string;
	avatarHue: number;
}

export type BookStage =
	| 'concept'
	| 'blueprint'
	| 'outline'
	| 'drafting'
	| 'editing'
	| 'design'
	| 'export'
	| 'published';

export type BookStatus = 'draft' | 'active' | 'review' | 'complete' | 'archived';

export interface Scene {
	id: string;
	title: string;
	summary: string;
	purpose: string;
	status: 'planned' | 'drafted' | 'revised';
	/** Harmon story-circle audit */
	circuit?: {
		you: boolean;
		need: boolean;
		go: boolean;
		search: boolean;
		find: boolean;
		take: boolean;
		return: boolean;
		change: boolean;
	};
}

export interface Chapter {
	id: string;
	number: number;
	part: string;
	title: string;
	summary: string;
	purpose: string;
	pov: string;
	status: 'planned' | 'drafting' | 'drafted' | 'edited' | 'approved';
	wordCount: number;
	targetWords: number;
	content: string;
	scenes: Scene[];
	notes?: string;
	updatedAt: string;
}

export interface Character {
	id: string;
	name: string;
	role: 'protagonist' | 'antagonist' | 'ally' | 'mentor' | 'minor';
	age?: string;
	occupation: string;
	want: string;
	need: string;
	wound: string;
	arc: string;
	voice: string;
	tier: 1 | 2 | 3;
	color: string;
}

export interface WorldEntry {
	id: string;
	category: 'Place' | 'Faction' | 'Technology' | 'Magic' | 'Culture' | 'Timeline';
	name: string;
	description: string;
	rules: string;
}

export interface CanonRule {
	id: string;
	rule: string;
	scope: string;
	status: 'locked' | 'flexible';
}

export interface StoryBible {
	characters: Character[];
	world: WorldEntry[];
	canon: CanonRule[];
	glossary: { term: string; definition: string }[];
	timeline: { when: string; event: string }[];
	styleGuide: {
		pov: string;
		tense: string;
		distance: string;
		dialogue: string;
		avoid: string;
	};
}

export interface ResearchKeyword {
	keyword: string;
	volume: number;
	difficulty: number;
	intent: 'commercial' | 'informational' | 'long-tail';
	opportunity: number;
}

export interface ComparableTitle {
	title: string;
	author: string;
	price: number;
	rating: number;
	reviews: number;
	rank: number;
	angle: string;
}

export interface MarketResearch {
	demandScore: number;
	competitionScore: number;
	priceMin: number;
	priceMax: number;
	suggestedPrice: number;
	keywords: ResearchKeyword[];
	comps: ComparableTitle[];
	audienceInsight: string;
	positioning: string;
	costEstimate: { label: string; value: number }[];
	channels: { name: string; fit: number; note: string }[];
	updatedAt: string;
}

export interface CoverDesign {
	palette: 'midnight' | 'parchment' | 'forest' | 'oxide' | 'violet' | 'bone';
	motif: 'rings' | 'arch' | 'waves' | 'grid' | 'botanical' | 'constellation';
	typography: 'editorial' | 'modern' | 'classic' | 'brutalist';
	tagline: string;
	backCopy: string;
	spineText: string;
	imprint: string;
	updatedAt: string;
}

export interface CraftReport {
	aiismScore: number;
	readability: number;
	pacing: { chapter: string; tension: number; note: string }[];
	sceneCircuits: { chapter: string; complete: number; total: number }[];
	continuity: { severity: 'high' | 'medium' | 'low'; message: string; where: string }[];
	protocols: { id: string; name: string; enabled: boolean; note: string }[];
	genreRouting: { protocol: string; applies: 'core' | 'adapt' | 'optional' | 'skip' }[];
	updatedAt: string;
}

export interface GenerationConfig {
	provider: string;
	model: string;
	styleAnchor: string;
	temperature: number;
	autonomy: 'copilot' | 'supervised' | 'autonomous';
	budgetCap: number;
	protocols: string[];
}

export interface Book {
	id: string;
	title: string;
	subtitle: string;
	author: string;
	genre: string;
	audience: string;
	language: string;
	description: string;
	logline: string;
	premise: string;
	themes: string[];
	hooks: string[];
	usps: string[];
	keywords: string[];
	status: BookStatus;
	stage: BookStage;
	targetWords: number;
	wordCount: number;
	quality: number;
	progress: number;
	series: string;
	volume: number;
	isbn: string;
	trimSize: string;
	createdAt: string;
	updatedAt: string;
	cover: CoverDesign;
	bible: StoryBible;
	research: MarketResearch;
	craft: CraftReport;
	chapters: Chapter[];
	config: GenerationConfig;
	publishedAt?: string;
}

export interface AgentRun {
	id: string;
	bookId: string;
	bookTitle: string;
	pipeline: string;
	/** Pipeline kind that produced the run: the specialist roster keys off it. */
	kind?: 'full-book' | 'blueprint' | 'draft' | 'chapters' | 'editorial' | 'research' | 'design' | 'export';
	status: 'queued' | 'running' | 'paused' | 'complete' | 'failed';
	progress: number;
	startedAt: string;
	finishedAt?: string;
	cost: number;
	tokens: number;
	model: string;
	steps: { name: string; status: 'pending' | 'running' | 'done' | 'failed'; detail?: string }[];
	logs: { t: string; level: 'info' | 'ok' | 'warn' | 'error'; message: string }[];
}

export interface Activity {
	id: string;
	kind: 'draft' | 'edit' | 'agent' | 'design' | 'export' | 'billing' | 'member';
	title: string;
	detail: string;
	at: string;
	bookId?: string;
}

/** Per-account product preferences, synced with the workspace. */
export interface Preferences {
	appearance: {
		accent: 'gold' | 'teal' | 'violet' | 'rose';
		density: 'comfortable' | 'compact';
		/** Root font scale, 0.9 – 1.15. */
		fontScale: number;
		motion: 'full' | 'reduced';
		/** 3D press + glow feedback on controls. */
		glow: boolean;
	};
	reading: {
		fontSize: number;
		lineHeight: number;
		theme: 'paper' | 'ink' | 'sepia';
	};
	workflow: {
		genre: string;
		audience: string;
		targetWords: number;
		chapters: number;
		autonomy: 'copilot' | 'supervised' | 'autonomous';
		coverPalette: CoverDesign['palette'];
		language: string;
	};
	notifications: {
		/** Web push (optional — requires browser permission). */
		push: boolean;
		email: boolean;
		product: boolean;
	};
}

/** One paid or granted entitlement to download a completed e-book. */
export interface Purchase {
	bookId: string;
	bookTitle: string;
	amountKobo: number;
	currency: 'NGN';
	at: string;
	/** 'wallet' = settled from the E-WIN central wallet; 'admin' = operator pass. */
	mode: 'wallet' | 'admin';
	/** Set when settled from the central wallet: the quote that debited it. */
	quoteId?: string;
	/** Wallet reference (or the operator-pass marker) shown on the receipt. */
	receipt?: string;
	/** Set when this purchase generated downline compensation. */
	commissionKobo?: number;
}

export interface ReferralProfile {
	/** The user's identity on the central E-WIN platform. */
	ewinUserId: string;
	/** Shareable code; equals the E-WIN user id when linked to the hub. */
	code: string;
	referredBy?: string;
	downline: { id: string; name: string; joinedAt: string; purchases: number; earnedKobo: number }[];
	commissions: {
		id: string;
		from: string;
		bookTitle: string;
		amountKobo: number;
		rate: number;
		at: string;
		status: 'credited' | 'pending';
		creditId?: string;
	}[];
	earnedKobo: number;
}

export interface Workspace {
	id: string;
	name: string;
	plan: 'per-book';
	seats: number;
	seatsUsed: number;
	/** Naira price charged per completed, downloadable e-book. */
	price: number;
	currency: 'NGN';
	interval: 'book';
	renewal: string;
	status: 'active' | 'trialing' | 'past_due';
	booksThisMonth: number;
	wordsThisMonth: number;
	providers: { id: string; name: string; connected: boolean; models: string[]; lastUsed?: string }[];
}

export interface AppState {
	user: User | null;
	workspace: Workspace;
	books: Book[];
	runs: AgentRun[];
	activity: Activity[];
	onboarded: boolean;
	createdAt: string;
	updatedAt?: string;
	syncKey?: string;
	/** Where this workspace payload was last written from (audit tag only). */
	source?: 'empty' | 'live' | 'imported';
	/** Product preferences (theme, reading, workflow, notifications). */
	preferences?: Preferences;
	/** Paid/granted download entitlements, newest first. */
	purchases?: Purchase[];
	/** E-WIN downline identity and compensation ledger. */
	referral?: ReferralProfile;
}

export interface ConceptInput {
	title: string;
	genre: string;
	audience: string;
	description: string;
	author: string;
	length: string;
	persona: string;
}
