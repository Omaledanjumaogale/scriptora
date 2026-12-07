# Scriptora

**The enterprise AI publishing studio.** Concept → blueprint → outline → draft →
editorial → cover → EPUB/print. One governed pipeline, with a human at every gate.

Scriptora harmonizes the strongest ideas from seven open-source book-production
systems into a single studio: a locked story bible, twelve specialist agents,
scene-level craft protocols, market intelligence, a real cover-design system and
production-grade export.

**Live:** [scriptora.ewinproject.org](https://scriptora.ewinproject.org) ·
**Admin:** [scriptora.ewinproject.org/admin](https://scriptora.ewinproject.org/admin) ·
**Ecosystem:** [ewinproject.org/ecosystem](https://ewinproject.org/ecosystem)

> **Billing (NGN only):** **₦5,000 per complete e-book** — reading is free for the first **3 pages**, then a single unlock releases the full manuscript plus every download format (EPUB 3, print PDF, Markdown, HTML, TXT, JSON, DOCX). The unlock is debited from the reader's **E-WIN central wallet** (quote → hold → release, auto-refund on a failed build). There is no subscription and no second price anywhere in the product.
> **Access:** email + password is the primary sign-in (`/api/auth/register`, `/api/auth/login`), alongside Google, GitHub and E-WIN hub SSO ticket redemption (`/api/auth/hub/callback`). Passwords are hashed with PBKDF2-SHA256 (100,000 iterations, per-user salt) and never leave the Worker. The super-admin console at `/admin` is gated by a server-verified session (12-hour, HMAC-signed) and only the operator identity configured in `SUPER_ADMIN_EMAIL` can open it. Transactional email is delivered from the edge via Resend; the AI model registry (AGNES → OpenAI → Studio Engine fallback chain, naira-denominated cost caps) is server-authoritative.
> **Referrals:** every account carries an E-WIN user ID. When someone it invited generates and pays for an e-book, **25% of the ₦5,000 (₦1,250)** is credited to the inviter's wallet automatically — continuously, for every paid book, with an idempotent ledger in R2 that survives a Convex outage.

---

## Run it

```bash
npm install
cp .env.example .env.local   # fill server-side keys
npm run dev
```

Open the printed URL. For a local production check:

```bash
npm run check     # svelte-check + TypeScript
npm run build     # Cloudflare Pages build
npm run preview
```

The Vite dev server emulates the Cloudflare platform in memory (`platformProxy:
{ persist: false }`), so a stale `.wrangler` SQLite lock cannot block startup.

### First run

A fresh account starts from a genuinely **empty workspace** — no sample books,
no sample invoices, no invented activity. The overview shows the Brief → Draft →
Unlock path until the first book exists.

1. `StudioStore` loads cached state immediately (no blank screen, no sample data).
2. `/api/auth/session` resolves Google/GitHub/hub sign-in server-side.
3. `/api/state` pulls the account's Convex `studioStates` document by workspace key.
4. If the document exists it replaces local state; if not, the empty workspace
   is written up as this account's first document.
5. Every edit is debounced to Convex **and** mirrored to R2, so the workspace
   reopens intact while Convex is unavailable and re-syncs automatically when
   the deployment returns.

### Sign-in

`/login` offers **email + password** first (create an account or sign in), then
**Continue with Google**, **Continue with GitHub** and **Continue with E-WIN** as
alternatives. OAuth codes are exchanged on the server; the browser receives only
an HMAC-signed, HttpOnly session cookie. Passwords are stored as
`pbkdf2$<iterations>$<salt>$<hash>` and verified in constant time.
An invite link (`/login?ref=CODE`) is captured before sign-up or the OAuth
round-trip and linked to the new account once, server-side.

### Preferences, notifications and reading

`/app/settings` is the user's own control surface: appearance (accent, density,
motion, glow), reading (type size, line height, paper/sepia/night), workflow
defaults (genre, audience, target length, chapters, autonomy, cover palette,
language), notifications (push opt-in, product and email), referral wallet,
workspace export/import and per-account cache clearing. Preferences apply
instantly through `data-*` attributes on the document root and persist per account.

Push notifications are **optional** and degrade silently: the toggle only appears
when the browser supports Web Push and the deployment has `VAPID_PUBLIC_KEY` /
`VAPID_PRIVATE_KEY`. iOS users get an Add-to-Home-Screen guidance flow with
startup images for every current iPhone/iPad resolution, and the installed PWA
opens standalone with the manifest `display: standalone`.

---

## What is inside

### Studio

| Area | Capability |
| --- | --- |
| Overview | Production queue, word count, quality, activity, next best action |
| Library | Search, filter, sort, create, archive |
| Book workspace | Overview, blueprint, outline, chapters, story bible, craft, market, cover, exports, runs |
| Chapter editor | Markdown manuscript, split/read view, scene plan, health, approve, scan, AI draft |
| Agent Studio | Pipeline launcher, live steps and logs, cost/token accounting, routing, human gates |
| Specialists | Twelve agents with mandates, models, protocols and guardrails (operator roster now in the super-admin console) |
| Analytics | Throughput, spend, quality, genre mix, protocol coverage |
| Billing | ₦5,000-per-e-book model, live E-WIN central wallet balance, debit ledger |
| Settings | Workspace, members, provider routing, protocol defaults, exports |

### Production pipeline

`full-book`, `blueprint`, `draft`, `chapters`, `editorial`, `research`, `design`, `export`

Every run records:

- named steps with status and detail
- streaming-style log entries (`info`, `ok`, `warn`, `error`)
- model, token count, cost, progress
- human review gates that an agent cannot bypass

### Harmonized feature map

| Source | Adopted |
| --- | --- |
| **Reference products** (public UX study) | Guided manuscript studio, conversational brief intake, chapter ledger, premium editorial feel, billing/onboarding flow |
| **AI-Book-Generator** | Multi-provider routing, agent mode, streaming progress, cover generation, multi-format export |
| **LibriScribe** | Specialist agents (`concept`, `outliner`, `chapter_writer`, `character`, `worldbuilding`, `editor`, `fact_checker`, `plagiarism`, `style`), narrative graph and canon invariants |
| **book-generator** | KDP market analysis, topic/comp scoring, cover pipeline, front/back matter, compile-and-validate export |
| **writing-template-for-ai** | `BOOK_BLUEPRINT.md`, genre routing, five prose protocols: AI-ism suppression, semantic gradient, Yorke dramatic architecture, character hierarchy, fractal scene architecture |
| **bookwriter** | Outline-first workflow, chapter targets, revision passes |
| **awesome-ai-book-writing** | Prompt and tooling catalog used to choose the specialist behaviors |
| **ai-book-generator** | Lightweight genre-aware generation and export patterns |

### Design system

- Dark archival canvas `#080a0e`, gold `#e0b872`, teal `#7dd3c0`
- Fraunces for display, Inter for UI, JetBrains Mono for data
- Custom cover renderer: six palettes, six motif systems, four type directions,
  front/back/spine, print-safe colors
- Responsive app shell, command palette (`⌘K`), toasts, modals, progress,
  sparklines, donuts and manuscript typography
- All UI is hand-built; no component kit or template theme

### Craft protocols

The genre router applies fiction protocols only to fiction, and swaps in
nonfiction protocols for business, self-help, essay and how-to books:

1. **AI-ism suppression** — remove stock phrasing, hedges and symmetrical
   paragraph rhythms
2. **Semantic gradient** — every scene must change the reader's understanding
3. **Yorke dramatic architecture** — desire, opposition, cost, resolution
4. **Character hierarchy** — tiered cast with want/need/wound and screen time
5. **Fractal scene architecture** — the eight-step circuit at scene and chapter
   scale
6. **Continuity invariants** — canon locks checked before export
7. **Voice anchor** — sampled style contract reapplied per chapter
8. **Human approval gates** — blueprint, continuity, cover and release

---

## Stack

| Layer | Choice |
| --- | --- |
| UI | Svelte 5 (runes), SvelteKit 2 |
| Styling | Tailwind CSS 4 via `@tailwindcss/vite` |
| State | `StudioStore` class with `$state`, `$derived`, `$effect` + localStorage |
| Backend | Convex production deployment + HTTP actions (`convex/`) |
| AI | AGNES AI `agnes-3.0-flash` via a Convex internal action |
| Email | Resend from `no-reply@ewinproject.org` |
| Wallet | E-WIN central wallet bridge (HMAC-SHA256, idempotent per quote) |
| Agent OS | GuruBot console relay (`/api/admin/gurubot`, token held server-side) |
| Auth | Email/password (PBKDF2-SHA256) + Google/GitHub OAuth + E-WIN hub SSO, HMAC-signed HttpOnly sessions |
| Deploy | `@sveltejs/adapter-cloudflare` → Cloudflare Pages |
| Export | JSZip EPUB 3, print-ready HTML/PDF, Markdown, HTML, TXT, JSON, DOCX-compatible |
| Research | Source inspection of seven open-source book-production systems (see `research/README.md`) |

### Live stack

| Integration | Production value |
| --- | --- |
| Studio | `https://scriptora.ewinproject.org` |
| Cloudflare Pages | project `scriptora`, branch `main` |
| Convex cloud | `https://disciplined-cuttlefish-2.eu-west-1.convex.cloud` |
| Convex HTTP actions | `https://disciplined-cuttlefish-2.eu-west-1.convex.site` |
| Google callback | `https://scriptora.ewinproject.org/api/auth/google/callback` |
| GitHub callback | `https://scriptora.ewinproject.org/api/auth/github/callback` |
| Admin console | `https://scriptora.ewinproject.org/admin` |
| Health probe | `https://scriptora.ewinproject.org/api/health` |

Server routes:

| Route | Purpose |
| --- | --- |
| `POST /api/auth/register` · `/api/auth/login` · `/api/auth/logout` | Email + password accounts |
| `GET /api/auth/google` · `/github` | Start OAuth with signed state cookie |
| `GET /api/auth/*/callback` · `/api/auth/hub/callback` | Exchange code, issue session, send welcome email |
| `GET /api/auth/session` | Current live user + integration presence |
| `GET/POST /api/state` | Pull/push the workspace document (R2 payload + Convex pointer) |
| `GET /api/wallet/balance` | Live E-WIN central wallet balance for the signed-in account |
| `GET /api/admin/state` · `/api/admin/users` | Operator workspace list and account directory |
| `POST /api/ai/chapter` | Authenticated AGNES generation with deterministic fallback |
| `POST /api/admin/login` | Super-admin session (`ADMIN_SESSION_SECRET`) |
| `GET /api/admin/data` | Live Convex overview + integration matrix |
| `POST /api/admin/email-test` | Resend deliverability check |
| `GET/POST /api/wallet/ebook` | Unlock quote, hold, release, refund |
| `GET /api/referrals` · `POST /api/referrals/link` · `POST /api/referrals/commission` | Invite graph and 25% wallet credit |
| `POST /api/support/request` | Access/wallet escalation to the operator |
| `GET /api/push/key` · `POST /api/push/subscribe` · `POST /api/push/unsubscribe` | Optional Web Push |
| `GET/POST /api/admin/gurubot` | GuruBot agent-console relay (admin session required) |
| `GET /api/health` | Public liveness probe (booleans only) |

### Convex

`convex/` contains the live schema and functions for workspaces, users, books,
chapters, agent runs, activities, invites and `studioStates`. HTTP actions are
gated by `ADMIN_SESSION_SECRET` and never expose provider keys.

```bash
npx convex deploy
npx convex env set ADMIN_SESSION_SECRET '…'
npx convex env set AGNES_AI_KEY '…'
npx convex env set RESEND_API_KEY '…'
```

See [`convex/README.md`](convex/README.md) for the full list.

### Cloudflare Pages

```bash
npm run build
npx wrangler pages deploy .svelte-kit/cloudflare --project-name scriptora --branch main
```

Production environment variables live in the Pages project (production and
preview), not in the repository. `scriptora.ewinproject.org` is a proxied CNAME
to `scriptora.pages.dev`.

| Variable | Required for | Notes |
| --- | --- | --- |
| `SUPER_ADMIN_EMAIL` · `ADMIN_SESSION_SECRET` | Admin console | Only this identity passes `/api/auth/session` → `isSuperAdmin` |
| `EWIN_WALLET_URL` · `EWIN_WALLET_SERVICE_KEY` | ₦5,000 unlock + 25% credit | Hub must also hold `EWIN_WALLET_KEY_SCRIPTORA` and verify `scriptora` |
| `GURUBOT_CONSOLE_URL` · `GURUBOT_CONSOLE_TOKEN` | GuruBot tab + handoff | Relay is live without them; the tab reports "token missing" |
| `VAPID_PUBLIC_KEY` · `VAPID_PRIVATE_KEY` | Optional Web Push | Toggle auto-hides when absent |
| `RESEND_API_KEY` | Welcome + support mail | Falls back to the operator inbox only when absent |
| `R2_*` | Durable state, referrals, push subscriptions | Survives Convex outages; auto-resyncs |

Every integration degrades explicitly instead of faking success: an unconfigured
wallet keeps downloads locked and offers "Request access", an unreachable Convex
keeps R2 + local state authoritative, and `/api/health` reports each boolean.

### E-WIN ecosystem

Scriptora is registered in the hub's application directory
(`src/lib/shared/ecosystemApplications.ts`), discovery topics, application
visuals and external platform registry. The hub links to the live studio and
the studio links back to `ewinproject.org`. Both sides intentionally keep
independent identity and billing while sharing discovery and design language.

### Security

- All provider keys stay in Convex env or Cloudflare Pages env; `.env.local` is ignored.
- Sessions are HMAC-SHA256 signed, HttpOnly, SameSite=Lax, 7 days, with a 12-hour admin session.
- OAuth uses a single-use state cookie and server-side token exchange.
- Convex HTTP actions compare bearer tokens in constant time.
- `/admin` is `noindex, nofollow`; `/api/*` and `/admin` are disallowed in `robots.txt`.
- Workspace state is capped at 8 MB per document.

---

## Project layout

```
src/
  app.css                    design tokens, components, manuscript styles
  lib/
    types.ts                 domain model
    engine.ts                deterministic concept/outline/prose/research/craft/cover
    pipeline.ts              auditable agent pipelines
    initial-state.ts         empty workspace factory (no sample content)
    store.svelte.ts          reactive store + local/live Convex sync
    export.ts                EPUB 3, print, Markdown, HTML
    components/              shell, covers, icons, charts, runs, modals
  server/                    env, sessions, OAuth, Convex client
  routes/
    +page.svelte             marketing site
    login/ onboarding/ admin/
    api/                     auth, state, AI, admin, health
    app/                     studio shell
      books/[id]/            book workspace
convex/                      schema, state, AI, email, HTTP actions
research/
  README.md                  source notes and synthesis decisions
```

---

## Evidence and method

Seven open-source book-production systems were inspected for agent architecture,
prompts, protocols, export formats and market analysis. The synthesis decisions
that survived into production are recorded in
[`research/README.md`](research/README.md); no third-party content is reproduced.

The studio keeps a deterministic engine so every flow stays reproducible offline
and in review. When a live session is present the Convex control plane and R2
become authoritative and chapter generation calls AGNES; if the provider fails,
the studio falls back to the deterministic engine rather than blocking the
manuscript.

---

## Rights

All titles, characters, prose and covers shown on the marketing site are
original synthetic content created for this project. No third-party content is
reproduced.

**Scriptora** — built 2026.
