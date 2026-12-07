# Research notes (historical)

These notes record the landscape study that shaped Scriptora's architecture.
They are kept for provenance. None of the material below is used at runtime:
Scriptora ships a deterministic studio engine plus the live AGNES provider,
and contains no copied third-party content.

## Reference product observation

Smithbook is behind Cloudflare and rejects ordinary HTML fetches, so the
installed REA runtime observer (`rea capture-browser-scenario`) was used with
Playwright Chromium in launch mode and `capture.at_end` (screenshot, DOM,
accessibility, URL, storage) plus `capture.events` (console, page errors,
network).

- Marketing site: guided book-production pitch, testimonial embed, pricing and
  a "make my book" funnel.
- Writer app: conversational intake assistant and a manuscript workspace.

Screenshots, DOM dumps and event envelopes are not committed; they were
reference evidence only and are reproducible from the public sites.

## Source repositories inspected

1. **ai-book-generator** — multi-provider routing, agent mode, streaming,
   cover generation, multi-format export.
2. **awesome-ai-book-writing** — catalogue of book-writing prompts and tools.
3. **book-generator** — KDP market analysis, cover pipeline, front/back matter.
4. **bookwriter** — outline-first generation, chapter targets, revision passes.
5. **libriscribe** — specialist agents, narrative graph, canon invariants.
6. **writing-template-for-ai** — `BOOK_BLUEPRINT.md`, genre routing and the
   prose protocols (AI-ism suppression, semantic gradient, Yorke architecture,
   character hierarchy, fractal scene architecture).

## Synthesis decisions that survived into production

- One **governed pipeline** rather than a prompt box: stage gates, run logs,
  model routing, cost caps and an audit feed.
- A **story bible + canon invariants** as the spine; chapters are audited
  against canon before export.
- **Genre routing**: fiction protocols only for fiction; nonfiction gets
  practice/evidence protocols.
- **Real deliverables**: EPUB 3, print PDF, Markdown, HTML, TXT and JSON.
- **Human authority**: blueprint, high-severity continuity, cover and release
  are never approved by an agent.
- **Billing**: one ₦5,000 unlock per completed e-book, debited from the E-WIN
  central wallet; 25% referral credit to the inviter.
