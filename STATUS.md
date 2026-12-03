# Status

## feat/backoffice-roles (plan: arunika_app `openspec/changes/update-backoffice-roles`)

Done:
- `AdminRole` is `admin | approver | reviewer`; `useCanPublish` is false only for reviewers; new `useIsAdmin`.
- "Pengguna" page (admin only) replaces the roles page: list, add (email + role), change role, remove. `/settings/roles` redirects to `/settings/users`.
- "Butuh peran Publisher" became "Butuh peran Approver".
- `src/test/contract/openapi.yaml` refreshed from the backend branch.

Run: `npx tsc -b`, `npx vitest run` (315 passed), `npx eslint .` (0 errors, 42 existing warnings).

NOT run: `vite build`, or anything in a real browser. The full vitest run printed 2 unhandled errors (`window is not defined` at teardown, and one from ProductsPage); HurufPages passes with no error when run alone.

Ships together with the backend PR (arunika-backend `feat/backoffice-roles`); the admin must set `ADMIN_DEFAULT_PASSWORD` on the server first.

## Tanya Alam (2026-12-03)

New "Tanya Alam" section in the navigation, with the pages the writing and
review team works in:

- **Pustaka spesies** and the species editor: fields, a character counter per
  line, an audio URL per clip with a play button that appears only when the
  recording can actually be played, stale and missing markers, look-alikes, the
  Kartu Koleksi picker, a preview of the child's screen, and submit, approve or
  return by role. A live species keeps serving its approved version while a new
  one waits, and the editor says so.
- **Antrean tulis**: what children photographed that the library has no entry
  for, danger groups first, with "Kurasi" to start a draft from the group's
  template safety.
- **Templat grup**: approver-only, with the floor of a never-safe group
  explained rather than silently enforced.
- **Lencana**: the new badges page. A new badge starts switched off, an
  approver turns it on, and after that its rule is fixed.
- **Mutu dan biaya**: bands, sources, corrections, cost and latency per
  provider, the species children keep correcting, and the list of recordings
  that cannot be played.
- **Pengaturan**: kill switch, limits, Pl@ntNet plan, thresholds, routes,
  prices and the weekly missions. The page explains why a threshold is refused
  instead of only passing it to the backend.
- **Evaluasi** (admin): runs over a labelled CSV, the metrics per provider with
  "bahaya terlewat" first, the comparison with the previous run, and applying a
  clean run's calibration curve.

The old `content/BadgesPage` and its `/admin/content/badges` client are gone;
`/content/badges` redirects to the new page.

Run: `npm run lint` (0 errors), `tsc -b --noEmit`, `npx vitest run` — 336 tests
in 34 files pass, including 28 new ones for these pages. The contract fixture
`src/test/contract/openapi.yaml` is synced from the backend branch, so the
contract test covers the new routes.

Not run: no browser, so nothing was clicked by hand and no Playwright run; the
pages have never talked to a real backend.
