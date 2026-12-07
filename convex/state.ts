import { internalMutation, internalQuery } from './_generated/server';
import { v } from 'convex/values';

const SCHEMA_VERSION = 2;

/**
 * studioStates is a thin control-plane table: one small document per workspace
 * key. The serialized AppState bulk payload lives in Cloudflare R2 (see
 * src/lib/server/r2.ts); `r2Key` points at it and precomputed aggregate counts
 * (`bookCount`, `wordCount`, `sizeBytes`) let the admin overview run without
 * ever reading the payload. `state` is only populated for legacy inline
 * documents written before the R2 migration.
 */
export const get = internalQuery({
	args: { workspaceKey: v.string() },
	handler: async (ctx, { workspaceKey }) => {
		return await ctx.db
			.query('studioStates')
			.withIndex('by_workspace', (q) => q.eq('workspaceKey', workspaceKey))
			.first();
	}
});

export const upsert = internalMutation({
	args: {
		workspaceKey: v.string(),
		userEmail: v.string(),
		state: v.optional(v.any()),
		r2Key: v.optional(v.string()),
		sizeBytes: v.optional(v.number()),
		bookCount: v.optional(v.number()),
		wordCount: v.optional(v.number()),
		source: v.optional(v.union(v.literal('live'), v.literal('imported'), v.literal('empty')))
	},
	handler: async (ctx, args) => {
		const now = new Date().toISOString();
		const existing = await ctx.db
			.query('studioStates')
			.withIndex('by_workspace', (q) => q.eq('workspaceKey', args.workspaceKey))
			.first();
		if (args.r2Key) {
			// Pointer mode: the bulk payload is in R2, so replace the whole
			// document to drop any legacy inline `state` field.
			const doc = {
				workspaceKey: args.workspaceKey,
				userEmail: args.userEmail,
				r2Key: args.r2Key,
				sizeBytes: args.sizeBytes,
				bookCount: args.bookCount,
				wordCount: args.wordCount,
				schemaVersion: SCHEMA_VERSION,
				source: args.source ?? 'live',
				createdAt: existing?.createdAt ?? now,
				updatedAt: now
			};
			if (existing) {
				await ctx.db.replace(existing._id, doc);
				return existing._id;
			}
			return await ctx.db.insert('studioStates', doc);
		}
		if (!args.state) throw new Error('Either r2Key or state is required');
		if (existing) {
			await ctx.db.patch(existing._id, {
				userEmail: args.userEmail,
				state: args.state,
				source: args.source ?? 'live',
				schemaVersion: SCHEMA_VERSION,
				updatedAt: now
			});
			return existing._id;
		}
		return await ctx.db.insert('studioStates', {
			workspaceKey: args.workspaceKey,
			userEmail: args.userEmail,
			state: args.state,
			schemaVersion: SCHEMA_VERSION,
			source: args.source ?? 'live',
			createdAt: now,
			updatedAt: now
		});
	}
});

export const remove = internalMutation({
	args: { workspaceKey: v.string() },
	handler: async (ctx, { workspaceKey }) => {
		const existing = await ctx.db
			.query('studioStates')
			.withIndex('by_workspace', (q) => q.eq('workspaceKey', workspaceKey))
			.first();
		if (existing) await ctx.db.delete(existing._id);
		return Boolean(existing);
	}
});

export const list = internalQuery({
	args: { limit: v.optional(v.number()) },
	handler: async (ctx, { limit }) => {
		const rows = await ctx.db.query('studioStates').collect();
		return rows
			.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
			.slice(0, Math.max(1, Math.min(limit ?? 100, 300)));
	}
});

type InlineState = {
	books?: Array<Record<string, unknown>>;
	runs?: Array<Record<string, unknown>>;
	workspace?: { name?: string; plan?: string; status?: string };
	user?: { name?: string; email?: string } | null;
};

export const overview = internalQuery({
	args: {},
	handler: async (ctx) => {
		const states = await ctx.db.query('studioStates').collect();

		// Pointer documents carry precomputed counts, so the overview never
		// reads the R2 payload — and legacy inline documents keep working.
		const totals = states.reduce(
			(acc, s) => {
				const inline = (s.state ?? undefined) as InlineState | undefined;
				const books = s.bookCount ?? (inline?.books ?? []).length;
				const words = s.wordCount ?? (inline?.books ?? []).reduce((sum, b) => sum + Number(b.wordCount ?? 0), 0);
				const runs = (inline?.runs ?? []).length;
				return {
					books: acc.books + books,
					words: acc.words + words,
					runs: acc.runs + runs,
					// Wallet revenue projection (naira): ₦5,000 per completed,
					// downloadable e-book in each workspace catalogue.
					revenue: acc.revenue + books * 5000,
					bytes: acc.bytes + (s.sizeBytes ?? 0)
				};
			},
			{ books: 0, words: 0, runs: 0, revenue: 0, bytes: 0 }
		);

		// Per-book rows come from inline documents; pointer workspaces surface
		// as one live aggregate row so the catalogue never lies about a
		// workspace it cannot see into for free.
		const inlineBooks = states.flatMap((s) =>
			(((s.state ?? undefined) as InlineState | undefined)?.books ?? []).map((b) => ({
				id: String(b.id ?? ''),
				title: String(b.title ?? 'Untitled'),
				author: String(b.author ?? ''),
				stage: String(b.stage ?? ''),
				status: String(b.status ?? ''),
				wordCount: Number(b.wordCount ?? 0),
				targetWords: Number(b.targetWords ?? 0),
				quality: Number(b.quality ?? 0),
				progress: Number(b.progress ?? 0),
				workspaceKey: s.workspaceKey
			}))
		);
		const pointerRows = states
			.filter((s) => s.r2Key)
			.map((s) => ({
				id: `workspace:${s.workspaceKey}`,
				title: `Workspace ${s.workspaceKey}`,
				author: s.userEmail,
				stage: 'live · R2',
				status: 'active',
				wordCount: s.wordCount ?? 0,
				targetWords: 0,
				quality: 0,
				progress: 0,
				workspaceKey: s.workspaceKey
			}));

		const members = states.map((s) => {
			const inline = (s.state ?? undefined) as InlineState | undefined;
			return {
				workspaceKey: s.workspaceKey,
				email: inline?.user?.email ?? s.userEmail,
				name: inline?.user?.name ?? s.userEmail,
				workspace: inline?.workspace?.name ?? s.workspaceKey,
				updatedAt: s.updatedAt,
				books: s.bookCount ?? (inline?.books ?? []).length,
				sizeBytes: s.sizeBytes ?? 0,
				storage: s.r2Key ? 'r2' : 'inline'
			};
		});

		return {
			workspaces: states.length,
			books: totals.books,
			words: totals.words,
			runs: totals.runs,
			liveRuns: 0,
			revenue: totals.revenue,
			stateBytes: totals.bytes,
			booksList: [...inlineBooks, ...pointerRows].sort((a, b) => b.wordCount - a.wordCount).slice(0, 100),
			members: members.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
			recent: states.slice(0, 20).map((s) => ({
				workspaceKey: s.workspaceKey,
				userEmail: s.userEmail,
				updatedAt: s.updatedAt,
				source: s.source,
				storage: s.r2Key ? 'r2' : 'inline'
			}))
		};
	}
});
