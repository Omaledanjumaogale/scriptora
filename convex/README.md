# Scriptora backend (Convex control plane)

Scriptora is a SvelteKit app on Cloudflare Pages. Convex is the **control plane**
and Cloudflare R2 is the **bulk store**:

- The serialized `AppState` for a workspace is written to R2 at
  `{workspaceKey}/state.json` (see `src/lib/server/r2.ts`).
- Convex keeps one small pointer document per workspace in `studioStates`
  (`r2Key`, `sizeBytes`, `bookCount`, `wordCount`, `source`) plus the
  aggregate overview the super-admin console reads.
- Every browser write goes through the SvelteKit server (`/api/state`), which
  authenticates the session cookie, writes R2, then upserts the pointer.
  Convex is never called from the browser.

There is no demo mode and no seeded catalogue: a new account starts with an
empty workspace.

Deployment: `https://disciplined-cuttlefish-2.eu-west-1.convex.cloud`
HTTP actions: `https://disciplined-cuttlefish-2.eu-west-1.convex.site`

## Tables

| Table | Purpose |
| --- | --- |
| `workspaces` | Workspace identity, plan, seats, AI credits, renewal |
| `users` | Workspace members and roles |
| `books` | Concept, blueprint, story bible, research, craft, cover, config |
| `chapters` | Chapter ledger, scene circuits, manuscript prose |
| `agentRuns` | Pipeline steps, logs, cost, tokens, status |
| `activities` | Human-readable audit feed |
| `invites` | Seat invitations |
| `studioStates` | Per-workspace pointer to the R2 payload + aggregate counts |

## Functions

- `workspace.bootstrap` — idempotent workspace + owner creation
- `workspace.listActivities`, `workspace.logActivity`, `workspace.invite`
- `books.list`, `books.get`, `books.create`, `books.updateMeta`
- `books.createChapter`, `books.saveChapter`, `books.approveChapter`
- `runs.listByBook`, `runs.listByWorkspace`, `runs.create`, `runs.update`, `runs.appendLog`
- `state.get`, `state.upsert`, `state.remove`, `state.list`, `state.overview`
- `ai.generateChapter` — AGNES `agnes-3.0-flash` internal action

## HTTP actions

All routes except `/health` require `Authorization: Bearer $ADMIN_SESSION_SECRET`.

| Route | Method | Purpose |
| --- | --- | --- |
| `/health` | GET | Capability probe |
| `/state?key=...` | GET | Read a workspace pointer |
| `/state` | POST | Upsert `{ workspaceKey, userEmail, r2Key, source }` or an inline `state` |
| `/state/delete` | POST | Remove `{ workspaceKey }` |
| `/admin/overview` | GET | Workspaces, books, words, runs, revenue, members |
| `/ai/chapter` | POST | AGNES chapter generation |
| `/email` | POST | Resend transactional email |

## Environment

```bash
npx convex env set ADMIN_SESSION_SECRET '…'
npx convex env set AGNES_AI_KEY '…'
npx convex env set AGNES_API_BASE_URL 'https://apihub.agnes-ai.com/v1'
npx convex env set AGNES_MODEL 'agnes-3.0-flash'
npx convex env set RESEND_API_KEY '…'
npx convex env set RESEND_FROM_EMAIL 'Scriptora <no-reply@ewinproject.org>'
```

`ADMIN_SESSION_SECRET` must be the same value configured on Cloudflare Pages:
it is the shared secret between the app server and this deployment.

Secrets live in `npx convex env` / `wrangler pages secret` only — never in the
repository and never in the browser.

## Local development

```bash
npx convex dev          # generates convex/_generated and pushes schema
npx convex dashboard    # inspect data
```

## Deploy

```bash
npx convex deploy
```
