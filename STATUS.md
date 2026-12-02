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
