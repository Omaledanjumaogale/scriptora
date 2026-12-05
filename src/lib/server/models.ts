import type { RequestEvent } from '@sveltejs/kit';
import { runtimeEnv } from './env';

/**
 * Central AI model registry (E-WIN platform spec §8).
 *
 * The registry is server-authoritative: entries come from deployment env, the
 * browser never chooses a provider, and every generation walks the fallback
 * chain under a hard cost cap. `deterministic` is the always-available local
 * engine that terminates the chain so the studio never hard-fails.
 *
 * Cost accounting is Nigeria Naira: each provider declares a rate per 1k
 * tokens and every run is capped at AI_RUN_COST_CAP_NAIRA before dispatch.
 */

export type ModelEntry = {
	id: string;
	label: string;
	kind: 'remote' | 'deterministic';
	enabled: boolean;
	/** Lower runs first. */
	priority: number;
	model: string;
	/** Internal accounting rate, naira per 1k tokens. */
	nairaPer1kTokens: number;
};

export type RegistryDecision = {
	entry: ModelEntry;
	/** Hard token ceiling for this dispatch, derived from targetWords + cap. */
	maxTokens: number;
	/** Estimated worst-case cost for the dispatch, in naira. */
	estimatedCostNaira: number;
	capped: boolean;
	chain: string[];
};

export function modelRegistry(event: RequestEvent): ModelEntry[] {
	const env = runtimeEnv(event);
	const entries: ModelEntry[] = [
		{
			id: 'agnes',
			label: `AGNES ${env.AGNES_MODEL ?? 'agnes-3.0-flash'}`,
			kind: 'remote',
			enabled: Boolean(env.AGNES_AI_KEY),
			priority: 1,
			model: env.AGNES_MODEL ?? 'agnes-3.0-flash',
			nairaPer1kTokens: Number(env.AGNES_NAIRA_PER_1K_TOKENS ?? 4)
		},
		{
			id: 'openai',
			label: `OpenAI ${env.OPENAI_MODEL ?? 'gpt-4o-mini'}`,
			kind: 'remote',
			// Optional secondary provider: activates only when a key is present.
			enabled: Boolean(env.OPENAI_API_KEY),
			priority: 2,
			model: env.OPENAI_MODEL ?? 'gpt-4o-mini',
			nairaPer1kTokens: Number(env.OPENAI_NAIRA_PER_1K_TOKENS ?? 12)
		},
		{
			id: 'deterministic',
			label: 'Studio Engine (local)',
			kind: 'deterministic',
			enabled: true,
			priority: 99,
			model: 'studio-deterministic-1',
			nairaPer1kTokens: 0
		}
	];
	return entries.sort((a, b) => a.priority - b.priority);
}

export function fallbackChain(event: RequestEvent): string[] {
	return modelRegistry(event)
		.filter((e) => e.enabled)
		.map((e) => e.id);
}

/**
 * Resolve the provider for one generation under the cost cap. The chain is
 * [primary, ...fallbacks, deterministic]; each attempt may move down the chain
 * when a provider errors — callers do that, this decides the ceiling + cost.
 */
export function decideGeneration(
	event: RequestEvent,
	input: { requestedModel?: string; targetWords: number; operator?: boolean }
): RegistryDecision {
	const env = runtimeEnv(event);
	const baseCap = Math.max(0, Number(env.AI_RUN_COST_CAP_NAIRA ?? 250));
	// RBAC: the super operator's runs get a 20× ceiling — effectively uncapped
	// for editorial workloads while remaining bounded for runaway loops.
	const capNaira = input.operator ? baseCap * 20 : baseCap;
	const registry = modelRegistry(event);
	const chain = fallbackChain(event);
	const primary =
		(input.requestedModel && registry.find((e) => e.enabled && e.id === input.requestedModel)) ||
		registry.find((e) => e.enabled) ||
		registry[registry.length - 1];
	const entry = primary ?? registry[registry.length - 1];
	// Worst case: ~2.2 tokens per word of output plus the prompt.
	const naturalTokens = Math.ceil(input.targetWords * 2.2) + 1200;
	const maxTokensByCost = entry.nairaPer1kTokens > 0 ? Math.floor((capNaira / entry.nairaPer1kTokens) * 1000) : naturalTokens;
	const maxTokens = Math.max(600, Math.min(naturalTokens, maxTokensByCost, 12_000));
	return {
		entry,
		maxTokens,
		estimatedCostNaira: Math.ceil((maxTokens / 1000) * entry.nairaPer1kTokens),
		capped: maxTokens < naturalTokens,
		chain
	};
}
