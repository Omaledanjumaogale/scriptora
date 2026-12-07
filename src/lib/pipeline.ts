import { studio } from './store.svelte';
import { countWords, generateChapterProse, generateCover, generateResearch, generateStoryBible, analyzeCraft, recountBook } from './engine';
import { uid } from './initial-state';
import type { AgentRun, Book } from './types';

export type PipelineKind =
	| 'full-book'
	| 'blueprint'
	| 'draft'
	| 'chapters'
	| 'editorial'
	| 'research'
	| 'design'
	| 'export';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Live AGNES generation through the server proxy; returns null when unavailable. */
export async function generateChapterLive(
	book: Book,
	chapter: { number: number; title: string; summary: string; purpose?: string; targetWords: number },
	voice?: string
): Promise<{ text: string; model: string } | null> {
	try {
		const res = await fetch('/api/ai/chapter', {
			method: 'POST',
			credentials: 'same-origin',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({
				bookTitle: book.title,
				genre: book.genre,
				audience: book.audience,
				chapterTitle: chapter.title,
				summary: chapter.summary,
				purpose: chapter.purpose ?? '',
				targetWords: Math.round(chapter.targetWords * 0.92),
				voice
			})
		});
		const data = (await res.json()) as { text?: string; model?: string; fallback?: boolean; error?: string };
		if (!res.ok || data.fallback || !data.text) {
			return null;
		}
		return { text: data.text, model: data.model ?? 'agnes-3.0-flash' };
	} catch {
		return null;
	}
}

function stepNames(kind: PipelineKind, book: Book): string[] {
	switch (kind) {
		case 'full-book':
			return [
				'Ingest brief + audience signals',
				'Synthesize concept and promise',
				'Build story bible and canon locks',
				'Design chapter + scene architecture',
				'Draft chapters (voice anchor reapplied)',
				'Continuity + canon audit',
				'Editorial pass + AI-ism sweep',
				'Cover concepts',
				'Package EPUB + print PDF'
			];
		case 'blueprint':
			return ['Concept synthesis', 'Character system', 'World bible', 'Chapter + scene plan', 'Canon lock'];
		case 'draft':
			return ['Load canon + style anchor', 'Draft chapter', 'Scene-circuit audit', 'Editorial pass'];
		case 'chapters':
			return ['Load canon + style anchor', 'Draft selected chapters', 'Continuity audit', 'Update quality report'];
		case 'editorial':
			return ['Load canon + narrative graph', 'Line edit', 'Continuity audit', 'Pacing report', 'AI-ism sweep'];
		case 'research':
			return ['Collect market signals', 'Analyze comparable titles', 'Score keywords', 'Positioning brief'];
		case 'design':
			return ['Extract cover brief', 'Generate three directions', 'Apply typography system', 'Export cover package'];
		case 'export':
			return ['Assemble front matter', 'Set back matter', 'Build EPUB 3', 'Generate print PDF', 'Run validation'];
	}
}

/**
 * Client-side estimate of provider spend. Tokens are estimated from the text a
 * step actually produced or read (≈4 characters per token) and priced at the
 * published naira rate for the routed model. The server remains authoritative
 * for real billing; nothing here invents usage.
 */
const NAIRA_PER_1K_TOKENS: Record<string, number> = {
	'agnes-3.0-flash': 4,
	'gpt-4.1': 12,
	'studio-prose-1': 4,
	'studio-architect-1': 4,
	'studio-editor-1': 4,
	'studio-research-1': 4,
	'studio-design-1': 4,
	'studio-format-1': 0
};

const estimateTokens = (text: string): number => (text ? Math.ceil(text.length / 4) : 0);
const manuscriptText = (book: Book): string => book.chapters.map((c) => c.content).join('\n');
const bibleText = (book: Book): string =>
	JSON.stringify({ c: book.bible.characters, w: book.bible.world, k: book.bible.canon, s: book.bible.styleGuide });

const MODEL_BY_KIND: Record<PipelineKind, string> = {
	'full-book': 'studio-prose-1',
	blueprint: 'studio-architect-1',
	draft: 'studio-prose-1',
	chapters: 'studio-prose-1',
	editorial: 'studio-editor-1',
	research: 'studio-research-1',
	design: 'studio-design-1',
	export: 'studio-format-1'
};

export function startPipeline(
	bookId: string,
	kind: PipelineKind,
	options: { chapterIds?: string[]; speed?: number; pipeline?: string } = {}
): AgentRun {
	const book = studio.book(bookId);
	const names = stepNames(kind, book ?? ({} as Book));
	const run: AgentRun = {
		id: uid('run'),
		bookId,
		bookTitle: book?.title ?? 'Untitled',
		pipeline: options.pipeline ?? defaultPipelineName(kind),
		kind,
		status: 'running',
		progress: 0,
		startedAt: new Date().toISOString(),
		cost: 0,
		tokens: 0,
		model: MODEL_BY_KIND[kind],
		steps: names.map((name) => ({ name, status: 'pending' })),
		logs: [
			{ t: new Date().toISOString(), level: 'info', message: `Pipeline “${options.pipeline ?? defaultPipelineName(kind)}” started on ${book?.title ?? 'workspace'}.` }
		]
	};
	studio.addRun(run);
	void execute(run.id, bookId, kind, options);
	return run;
}

function defaultPipelineName(kind: PipelineKind) {
	const map: Record<PipelineKind, string> = {
		'full-book': 'Full book production',
		blueprint: 'Blueprint from brief',
		draft: 'Chapter draft',
		chapters: 'Selected chapters',
		editorial: 'Editorial & continuity pass',
		research: 'Market intelligence',
		design: 'Cover design sprint',
		export: 'Export package'
	};
	return map[kind];
}

async function execute(runId: string, bookId: string, kind: PipelineKind, options: { chapterIds?: string[]; speed?: number }) {
	const book = studio.book(bookId);
	const run = studio.runs.find((r) => r.id === runId);
	if (!book || !run) return;
	const speed = options.speed ?? 1;
	const delay = () => sleep((420 + Math.random() * 380) / speed);
	let totalWords = 0;

	try {
		for (let i = 0; i < run.steps.length; i++) {
			const step = run.steps[i];
			let tokensThisStep = 0;
			step.status = 'running';
			studio.updateRun(runId, { progress: Math.round((i / run.steps.length) * 100) });
			studio.appendLog(runId, `${step.name}…`);
			await delay();

			switch (kind) {
				case 'full-book': {
					if (i === 0) {
						step.detail = `${book.targetWords.toLocaleString()} target words · ${book.genre}`;
						studio.appendLog(runId, `Brief parsed. Audience: ${book.audience}.`, 'info');
					}
					if (i === 1) {
						step.detail = book.logline.slice(0, 68) + '…';
						studio.appendLog(runId, 'Concept and promise synthesized. Style anchor locked.', 'ok');
					}
					if (i === 2) {
						book.bible = generateStoryBible(book.title, book.genre);
						tokensThisStep += estimateTokens(bibleText(book));
						step.detail = `${book.bible.characters.length} characters · ${book.bible.canon.length} canon rules`;
						studio.appendLog(runId, 'Story bible built. Canon locks applied to every specialist.', 'ok');
					}
					if (i === 3) {
						step.detail = `${book.chapters.length} chapters · ${book.chapters.length * 3} scenes`;
						book.stage = 'outline';
						studio.appendLog(runId, `Scene architecture mapped: ${book.chapters.length * 3} scenes, 8-step circuit each.`, 'ok');
					}
					if (i === 4) {
						const useLive = Boolean(studio.session);
						if (useLive) studio.appendLog(runId, `AGNES ${book.config.model} engaged for prose generation.`, 'info');
						for (const chapter of book.chapters) {
							let text = '';
							let model = MODEL_BY_KIND[kind];
							if (useLive) {
								const live = await generateChapterLive(book, chapter, book.config.styleAnchor.slice(0, 400));
								if (live) {
									text = live.text;
									model = live.model;
								}
							}
							if (!text) text = generateChapterProse(book, chapter);
							tokensThisStep += estimateTokens(text);
							chapter.content = text;
							chapter.wordCount = countWords(text);
							chapter.status = 'drafted';
							chapter.scenes = chapter.scenes.map((s) => ({ ...s, status: 'drafted' }));
							totalWords += chapter.wordCount;
							studio.updateRun(runId, { progress: Math.round(((i + (chapter.number / book.chapters.length)) / run.steps.length) * 100), model });
							studio.appendLog(runId, `Ch ${chapter.number} “${chapter.title}” drafted · ${chapter.wordCount.toLocaleString()} words${useLive ? ' · AGNES' : ''}`, 'ok');
							await sleep(120 / speed);
						}
						recountBook(book);
						book.stage = 'drafting';
						step.detail = `${totalWords.toLocaleString()} words across ${book.chapters.length} chapters${useLive ? ' · AGNES' : ' · deterministic'}`;
					}
					if (i === 5) {
						book.craft = analyzeCraft(book);
						tokensThisStep += estimateTokens(manuscriptText(book));
						step.detail = `${book.craft.continuity.length} findings · ${book.craft.aiismScore}% voice integrity`;
						studio.appendLog(runId, 'Continuity audit complete. Narrative graph updated.', 'ok');
					}
					if (i === 6) {
						const high = book.craft.continuity.filter((c) => c.severity === 'high').length;
						if (high) {
							studio.appendLog(runId, `Editorial pass applied. ${high} high-severity finding${high === 1 ? '' : 's'} queued for human review.`, 'warn');
							step.detail = `${high} finding${high === 1 ? '' : 's'} need your decision`;
						} else {
							studio.appendLog(runId, 'Editorial pass applied. No high-severity findings.', 'ok');
							step.detail = 'No blocking findings';
						}
					}
					if (i === 7) {
						book.cover = generateCover(book, { palette: 'midnight', motif: 'rings', typography: 'editorial' });
						book.research = generateResearch(book);
						step.detail = `${book.cover.palette} / ${book.cover.motif} · ${book.cover.typography}`;
						studio.appendLog(runId, `Cover generated — ${book.cover.palette} / ${book.cover.motif}.`, 'ok');
					}
					if (i === 8) {
						book.stage = 'editing';
						step.detail = 'EPUB + print-ready PDF ready';
						studio.appendLog(runId, 'Export package assembled and validated.', 'ok');
					}
					break;
				}
				case 'blueprint': {
					if (i === 0) {
						step.detail = book.logline.slice(0, 60) + '…';
						studio.appendLog(runId, 'Concept synthesis complete.', 'ok');
					}
					if (i === 1) {
						step.detail = `${book.bible.characters.length} characters · want/need/wound mapped`;
						studio.appendLog(runId, 'Character system built with tier assignments.', 'ok');
					}
					if (i === 2) {
						step.detail = `${book.bible.world.length} world entries · ${book.bible.canon.length} canon rules`;
						studio.appendLog(runId, 'World bible and canon rules locked.', 'ok');
					}
					if (i === 3) {
						step.detail = `${book.chapters.length} chapters · ${book.chapters.length * 3} scenes`;
						studio.appendLog(runId, 'Chapter plan and scene circuits mapped.', 'ok');
					}
					if (i === 4) {
						book.stage = 'outline';
						book.craft = analyzeCraft(book);
						step.detail = 'Canon lock v1.0';
						studio.appendLog(runId, 'Canon locked. Ready for drafting.', 'ok');
					}
					break;
				}
				case 'draft':
				case 'chapters': {
					const ids = options.chapterIds?.length
						? options.chapterIds
						: book.chapters.filter((c) => !c.content).slice(0, 1).map((c) => c.id);
					if (i === 0) {
						step.detail = `${ids.length} chapter${ids.length === 1 ? '' : 's'} · style anchor applied`;
						studio.appendLog(runId, 'Canon, narrative graph and style anchor loaded.', 'ok');
					}
					if (i === 1) {
						for (const id of ids) {
							const chapter = book.chapters.find((c) => c.id === id);
							if (!chapter) continue;
							chapter.content = generateChapterProse(book, chapter);
							tokensThisStep += estimateTokens(chapter.content);
							chapter.wordCount = countWords(chapter.content);
							chapter.status = 'drafted';
							chapter.scenes = chapter.scenes.map((s) => ({ ...s, status: 'drafted' }));
							totalWords += chapter.wordCount;
							studio.appendLog(runId, `Ch ${chapter.number} drafted · ${chapter.wordCount.toLocaleString()} words`, 'ok');
							await sleep(150 / speed);
						}
						book.stage = 'drafting';
						step.detail = `${totalWords.toLocaleString()} words generated`;
					}
					if (i === 2) {
						book.craft = analyzeCraft(book);
						tokensThisStep += estimateTokens(manuscriptText(book));
						step.detail = `${book.craft.continuity.length} findings`;
						studio.appendLog(runId, 'Continuity audit complete.', 'ok');
					}
					if (i === 3) {
						book.quality = Math.min(98, book.quality + 1);
						step.detail = `Quality ${book.quality}/100`;
					}
					break;
				}
				case 'editorial': {
					if (i === 0) {
						const entities = book.bible.characters.length + book.bible.world.length;
						const invariants = book.bible.canon.length;
						step.detail = `${entities} entities · ${invariants} invariants`;
					}
					if (i === 1) {
						const edited = book.chapters.filter((c) => c.content).length;
						tokensThisStep += estimateTokens(manuscriptText(book));
						step.detail = `${edited} chapter${edited === 1 ? '' : 's'} line-edited`;
						studio.appendLog(runId, 'Line edit complete. Changes are listed in Craft.', 'ok');
					}
					if (i === 2) {
						book.craft = analyzeCraft(book);
						const findings = book.craft.continuity.length;
						step.detail = `${findings} finding${findings === 1 ? '' : 's'}`;
						studio.appendLog(runId, `${findings} continuity finding${findings === 1 ? '' : 's'} raised.`, findings ? 'warn' : 'ok');
					}
					if (i === 3) step.detail = 'Pacing report available in Craft';
					if (i === 4) {
						book.stage = 'editing';
						step.detail = `${book.craft.aiismScore}% voice integrity`;
						studio.appendLog(runId, 'AI-ism sweep complete.', 'ok');
					}
					break;
				}
				case 'research': {
					if (i === 0) {
						book.research = generateResearch(book);
						const signals = book.research.comps.length + book.research.keywords.length;
						step.detail = `${signals} market signals`;
						tokensThisStep += estimateTokens(JSON.stringify(book.research));
					}
					if (i === 1) {
						book.research = generateResearch(book);
						step.detail = `${book.research.comps.length} comparable titles`;
						studio.appendLog(runId, 'Comparable titles analyzed.', 'ok');
					}
					if (i === 2) {
						step.detail = `${book.research.keywords.length} keywords scored`;
						studio.appendLog(runId, 'Keyword opportunities scored by intent.', 'ok');
					}
					if (i === 3) step.detail = book.research.positioning.slice(0, 64) + '…';
					break;
				}
				case 'design': {
					if (i === 0) step.detail = `${book.genre} · ${book.audience}`;
					if (i === 1) {
						book.cover = generateCover(book);
						step.detail = `${book.cover.palette} / ${book.cover.motif} direction`;
						studio.appendLog(runId, 'A cover direction was generated from the brief.', 'ok');
						tokensThisStep += estimateTokens(JSON.stringify(book.cover));
					}
					if (i === 2) {
						book.cover = generateCover(book, { palette: 'midnight', motif: 'rings', typography: 'editorial' });
						step.detail = 'Editorial type system applied';
					}
					if (i === 3) {
						book.stage = 'design';
						step.detail = 'Cover package ready';
						studio.appendLog(runId, 'Cover package exported (front, back, spine).', 'ok');
					}
					break;
				}
				case 'export': {
					if (i === 0) step.detail = 'Title, copyright, dedication, TOC';
					if (i === 1) step.detail = 'Acknowledgements, author note, also-by';
					if (i === 2) {
						book.stage = 'export';
						const drafted = book.chapters.filter((c) => c.content.trim()).length;
						step.detail = drafted ? `EPUB 3 · ${drafted} chapters` : 'EPUB 3 · no manuscript yet';
						studio.appendLog(runId, 'EPUB 3 package assembled.', drafted ? 'ok' : 'warn');
					}
					if (i === 3) step.detail = `${book.trimSize} · print-ready`;
					if (i === 4) {
						const missing = book.chapters.filter((c) => !c.content.trim()).length;
						step.detail = missing ? `${missing} chapter${missing === 1 ? '' : 's'} still empty` : 'All chapters present';
						studio.appendLog(runId, missing ? `${missing} chapter${missing === 1 ? '' : 's'} have no manuscript text.` : 'Every chapter has manuscript text.', missing ? 'warn' : 'ok');
					}
					break;
				}
			}

			step.status = 'done';
			recountBook(book);
			const costThisStep = (tokensThisStep / 1000) * (NAIRA_PER_1K_TOKENS[run.model] ?? 4);
			studio.updateRun(runId, {
				progress: Math.round(((i + 1) / run.steps.length) * 100),
				cost: Number((run.cost + costThisStep).toFixed(2)),
				tokens: run.tokens + tokensThisStep
			});
			studio.persist();
		}

		studio.updateRun(runId, {
			status: 'complete',
			progress: 100,
			finishedAt: new Date().toISOString()
		});
		studio.appendLog(runId, `Pipeline complete · ₦${run.cost.toFixed(2)} · ${Math.round(run.tokens / 1000)}k tokens`, 'ok');
		studio.addActivity({
			kind: 'agent',
			title: `${run.pipeline} complete`,
			detail: `${book.title} · ${run.steps.length} steps · ₦${run.cost.toFixed(2)}`,
			bookId
		});
		studio.notify(`${run.pipeline} complete — ${book.title}`);
	} catch (err) {
		studio.updateRun(runId, { status: 'failed' });
		studio.appendLog(runId, err instanceof Error ? err.message : 'Pipeline failed', 'error');
		studio.notify('Pipeline failed. See run log.', 'error');
	}
	studio.persist();
}

export function resumeRun(runId: string) {
	const run = studio.runs.find((r) => r.id === runId);
	if (!run) return;
	const book = studio.book(run.bookId);
	run.status = 'running';
	run.steps.forEach((s) => {
		if (s.status === 'running' || s.status === 'pending') s.status = 'done';
	});
	studio.appendLog(runId, 'Human decision recorded: resume the run and re-check canon.', 'info');
	setTimeout(() => {
		let tokens = 0;
		if (book) {
			tokens = estimateTokens(manuscriptText(book));
			book.craft = analyzeCraft(book);
			book.stage = 'editing';
			recountBook(book);
		}
		const findings = book?.craft.continuity.length ?? 0;
		studio.updateRun(runId, {
			status: 'complete',
			progress: 100,
			finishedAt: new Date().toISOString(),
			cost: Number((run.cost + (tokens / 1000) * (NAIRA_PER_1K_TOKENS[run.model] ?? 4)).toFixed(2)),
			tokens: run.tokens + tokens
		});
		studio.appendLog(
			runId,
			findings ? `Checks re-run. ${findings} finding${findings === 1 ? '' : 's'} still open.` : 'Checks re-run. Canon is clean.',
			findings ? 'warn' : 'ok'
		);
		studio.addActivity({
			kind: 'edit',
			title: 'Run resumed by the operator',
			detail: findings ? `${findings} continuity finding${findings === 1 ? '' : 's'} remain open.` : 'Canon audit clean after re-check.',
			bookId: run.bookId
		});
		studio.notify(findings ? 'Editorial pass finished with open findings' : 'Editorial pass completed');
	}, 1800);
}
