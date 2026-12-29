# Mediatheka (mediateka-api)

REST API for a personal media list (books, movies, series, games). Express 5, Prisma 7 with SQLite, Zod 4. Node runs the `.ts` files directly: there is no build step.

## Docs

- `PRD.md`: product scope and business rules. Read it before you change behavior of `/media` or `/auth`, add a validation rule, or decide whether a behavior is a bug or intended.
- `ROADMAP.md`: planned tasks in priority order. Read it when you choose the next task or plan a new feature.
- `specs/`: one spec per feature (`specs/<feature>.md`). Read the feature's spec before you build or change that feature.

## Checks

Run these before you report a change as done:

- `npm run typecheck`: `tsc` with no emit. Passes.
- `npm run lint`: ESLint with type-checked rules. Passes.
- `npm run format:check`: Prettier on the whole repo. Fails today on two Visual Studio files in `.vs/` (no `.prettierignore`, `.vs/` not in `.gitignore`). To check only your files, run `npx prettier --check <paths>`, for example `npx prettier --check src CLAUDE.md PRD.md`.

## Reuse before you add

Helpers:

- `validate({ body, query, params })` in `src/middleware/validate.ts`: attach Zod schemas to a route. The parsed body replaces `req.body`; parsed query and params go to `res.locals.query` and `res.locals.params`. Controllers read them from there (see `src/media/media.controller.ts`).
- `authenticate` and `getAuthUser(res)` in `src/middleware/authenticate.ts`: protect a router and get the current user. Cookie helpers `readSessionToken`, `setSessionCookie`, `clearSessionCookie` live in the same file.
- `errorHandler` in `src/middleware/error-handler.ts`: the one place that formats errors. A `ZodError` becomes 400 `{ message, errors: { field: [messages] } }`; an `http-errors` error keeps its status.
- `applyCompletionRule` in `src/media/completion-rule.ts`: the single source of truth for status, rating and `completedAt`. Call it on every create and update of a media item.
- `hashToken` in `src/helpers/hash-token.ts`: SHA-256 for session tokens.
- `env` in `src/config/env.ts`, `prisma` in `src/db/prisma.ts`, `logger` in `src/logger.ts`.
- `mediaSelect` and the `MediaItem` type in `src/media/media.service.ts`: the response shape of a media item.

Schemas:

- `src/media/media.schema.ts`: `mediaTypeSchema`, `mediaStatusSchema` (built from the Prisma enums), `ratingSchema`, `createMediaSchema`, `updateMediaSchema`, `listMediaQuerySchema`, `mediaIdParamsSchema`. The title rule (`titleSchema`) is file-local; reuse it inside this file.
- `src/auth/auth.schema.ts`: `registerSchema`, `loginSchema`.
- Derive input types with `z.infer` next to the schema, as these files do.

## Conventions

- Each feature folder (`src/auth`, `src/media`) has `*.router.ts` → `*.controller.ts` → `*.service.ts`, plus `*.schema.ts` and `*.router.test.ts`. Add new features in the same shape.
- Request bodies use `z.strictObject`, so unknown keys give 400.
- Services throw `http-errors` (`createError(404, ...)`). Express 5 forwards errors from async handlers, so let them throw.
- A business-rule violation throws a `ZodError` with the field in `path`, so the client gets a 400 field error. Pattern: `src/media/completion-rule.ts:24-30`.
- Scope every media query by `userId` in `where`. Another user's item answers 404 "Media item not found", the same as a missing item.
- Import local files with the `.ts` extension and use `import type` for types (`verbatimModuleSyntax`). Write only erasable TypeScript (`erasableSyntaxOnly`): use union types or the Prisma enums instead of TS `enum`, `namespace` or constructor parameter properties.
- API messages are in English.
- When you change an endpoint, update `docs/openapi.yaml` in the same change.

## Pitfalls

- The Prisma client lives in `generated/prisma` (gitignored) and is generated from `prisma/schema.prisma`. After a schema change, regenerate it, or the types and the database drift apart.
- `npm run db:reset` wipes `dev.db` and re-seeds the demo user `demo@example.com` / `password123`.
- Tests share one SQLite file, `test.db`: `vitest.global-setup.ts` deletes it and runs `prisma migrate deploy` before every run, files run one at a time (`vitest.config.ts`), and test files delete all users in `beforeEach`.
- `NODE_ENV` changes behavior (cookie `secure` in production, silent logger in test) but is missing from `.env.example`.
- Ownership in `update` is checked by a read and then a `where: { id, userId }` write, outside a transaction (`src/media/media.service.ts:95-116`). Keep the P2025 → 404 fallback if you touch it.
- Title length and rating range exist only in Zod; the database has no such constraints. Validate before you write to Prisma.
