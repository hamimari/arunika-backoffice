# arunika-backoffice — instructions for AI assistants

React + TypeScript + Vite admin panel for Arunika (Node 22 required, see `.nvmrc`).
Talks to `arunika-backend` under `/admin/...`. Specs and change proposals live in
`../arunika_app/openspec/` (OpenSpec) and `openspec/changes/` here.

## Commands

```bash
npm ci
make test-fast     # npm test (Vitest, no coverage)
make test-all      # lint + typecheck + coverage + ratchet (what a PR runs)
npm run lint
npx tsc -b --noEmit
npm run build
```

Playwright E2E (`npm run e2e`) needs the backend E2E stack and Docker; CI runs it
on merge, so do not try to run it in a sandbox without Docker.
See `docs/automation-testing.md`.

## Layout and conventions

- `src/pages/<area>/` one folder per admin area (analytics, content, orders,
  packages, payments, products, settings, users) · `src/api/` API clients ·
  `src/components/` shared UI · `src/hooks/` · `src/store/` · `src/test/` tests.
- New admin screen = page + API client function + route in `App.tsx` + menu entry
  + component test with `axios-mock-adapter`.
- Theme: background `#F6F3EF`, left menu 248 px, white tables with 1px `#ECE5DD`
  borders, orange accent buttons. UI strings are Indonesian.
- Every new feature of the app gets backoffice screens (word banks, content,
  moderation, quality). Backoffice never shows child content or photos, counts only,
  unless the feature spec says otherwise.
- Keep `eslint` and `tsc` clean and do not lower `coverage-baseline.json` or
  `bundle-baseline.json`.

## Git

Branch from `master`, never push to `master`. Branch names: `feat/…`, `fix/…`,
`chore/…`. Open a PR; do not merge it.
