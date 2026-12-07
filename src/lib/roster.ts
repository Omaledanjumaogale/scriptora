import type { PipelineKind } from './pipeline';

/**
 * The specialist roster — one source of truth shared by the author-facing
 * roster (/app/agents), the Agent Studio sidebar and the super-admin fleet
 * view. `model` is the routing contract each specialist is bound to; `kind`
 * is the pipeline it serves, which is how live status is derived (never
 * invented). Surfaces read `SPECIALISTS.length` instead of hard-coding a
 * headcount, so copy can never drift from the roster again.
 */
export type Specialist = {
	id: string;
	name: string;
	icon: string;
	role: string;
	model: string;
	kind: PipelineKind;
};

export const SPECIALISTS: Specialist[] = [
	{ id: 'orchestrator', name: 'Orchestrator', icon: 'git-merge', role: 'Routes work and maintains pipeline state.', model: 'studio-architect-1', kind: 'blueprint' },
	{ id: 'research', name: 'Research', icon: 'search', role: 'Collects approved sources and builds the retrieval index.', model: 'studio-research-1', kind: 'research' },
	{ id: 'concept', name: 'Concept', icon: 'lightbulb', role: 'Turns a brief into promise, logline, themes, hooks and USPs.', model: 'studio-architect-1', kind: 'blueprint' },
	{ id: 'outliner', name: 'Outliner', icon: 'list', role: 'Designs parts, chapters and scenes with dramatic purpose.', model: 'studio-architect-1', kind: 'blueprint' },
	{ id: 'character', name: 'Character', icon: 'users', role: 'Builds want / need / wound / arc and voice fingerprints.', model: 'studio-architect-1', kind: 'blueprint' },
	{ id: 'world', name: 'Worldbuilder', icon: 'globe', role: 'Maintains places, factions, rules, glossary and timeline.', model: 'studio-architect-1', kind: 'blueprint' },
	{ id: 'writer', name: 'Chapter Writer', icon: 'feather', role: 'Drafts complete chapters with a re-applied voice anchor.', model: 'agnes-3.0-flash', kind: 'draft' },
	{ id: 'editor', name: 'Editor', icon: 'pen', role: 'Line edits for clarity, rhythm and voice; applies the AI-ism sweep.', model: 'studio-editor-1', kind: 'editorial' },
	{ id: 'continuity', name: 'Continuity Auditor', icon: 'shield', role: 'Checks every claim against canon and the narrative graph.', model: 'studio-editor-1', kind: 'editorial' },
	{ id: 'pacing', name: 'Pacing Analyst', icon: 'pulse', role: 'Reads tension, scene length and chapter rhythm across the arc.', model: 'studio-editor-1', kind: 'editorial' },
	{ id: 'designer', name: 'Cover Designer', icon: 'palette', role: 'Builds cover directions, typography and back-cover copy.', model: 'studio-design-1', kind: 'design' },
	{ id: 'producer', name: 'Production', icon: 'download', role: 'Assembles front/back matter, EPUB, PDF and validation.', model: 'studio-format-1', kind: 'export' }
];

/** Pipelines that also exercise a specialist (full-book fans out to everyone). */
export function specialistBusy(id: string, activeKinds: string[]): boolean {
	const specialist = SPECIALISTS.find((s) => s.id === id);
	if (!specialist) return false;
	return activeKinds.some((kind) => kind === specialist.kind || kind === 'full-book');
}
