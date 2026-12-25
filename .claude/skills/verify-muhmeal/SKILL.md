---
name: verify-muhmeal
description: Drive muhmeal (shared kitchen manager: pantry stock, recipes, meal history, grocery trips; Symfony + Vue SPA) in a real headless browser on an isolated local Docker stack, to prove a UI change works. Use when a task touches muhmeal screens (Cook, Pantry, Recipes, History, Groceries) and you must show it working, not only that tests pass.
---

# Verify muhmeal

Surface: the Vue SPA in a browser. One helper, `.claude/skills/verify-muhmeal/scripts/verify` (Node, no new dependency), runs an isolated stack and drives it with the project's Playwright from `e2e/node_modules`. Run it from anywhere in the worktree. Never use `make up` or `make e2e` for verification: they use Louis's compose project, ports and database.

## Isolation

- Compose project `verify-muhmeal`, image `verify-muhmeal-dev`, own database volume.
- Ports 21020 app, 21021 Vite dev server (container side stays 5176, only the host side moves), 21022 OIDC mock, 21023 PostgreSQL. 21024-21029 are free.
- `compose.verify.yaml` points `ACCOUNTS_URL` and `DEFAULT_URI` at those ports, so the sign-in redirect and `redirect_uri` follow them. `doctor` checks both.
- Another run on the same ports means another agent is using this stack: stop, do not share it.

## Launch

```
.claude/skills/verify-muhmeal/scripts/verify up
```

First run builds the image if missing, runs `composer install` in a container, `npm ci` in `e2e/`, then starts php, database, node (Vite) and oidc, runs migrations and loads the demo fixtures. A first run takes several minutes, later runs well under one. Ready means the last line reads `ready: http://localhost:21020 ...`. `verify reset` reloads the fixtures (do it before a feature that expects the demo state).

## Doctor

```
.claude/skills/verify-muhmeal/scripts/verify doctor
```

Read-only. Exits 1 if a service is down, port 21020 is not ours, `/login` does not redirect to the OIDC mock on 21022 with `redirect_uri=http://localhost:21020/login/check`, the dev assets do not point at 21021, or the `demo` user is missing. Run it before driving and whenever something looks off.

## Drive

```
.claude/skills/verify-muhmeal/scripts/verify run <steps.mjs> [account]
```

The helper starts headless Chromium (1440x900, en-GB, Europe/Paris), signs in through the real OIDC mock (user `demo`, or `sam`, the second fixture account; button `Sign-in`) and calls the default export of your file:

```js
export default async ({ page, expect, shot, sql, base, session }) => {
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Pantry' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Pantry' })).toBeVisible();
    await shot('my-proof');
    console.log(sql(`select name from item order by name limit 3`));
};
```

- `page` and `expect` are Playwright's. `getByTestId` uses `data-test`. Prefer roles and accessible names: the main navigation is `getByRole('navigation', { name: 'Main' })` with links Cook, Recipes, Pantry, History; sheets are dialogs named after their action (`Cook <recipe>`, `Log a meal`, `New item`).
- `session(name, claims)` opens a second signed-in browser for another account (`session('sam')` is the other kitchen member; `claims` is the JSON for the mock sign-in, e.g. `{ email, name }`).
- `shot(name)` writes `<n>-<name>.png` in the run's evidence folder. A failed run writes `<n>-failure.png`.
- `sql(query)` runs psql in the database container and returns the result row (`a|b` columns). Also `verify sql "<query>"`. Tables: `item`, `recipe`, `recipe_line`, `meal`, `meal_line`, `grocery_list`, `grocery_item`, `app_user`. Stock amounts are counted in twelfths of the unit (12 = one pack).
- Page errors and console errors are printed. The dev stack sends no Content-Security-Policy, so the specs' CSP check does not apply here.
- The Playwright specs in `e2e/tests` target the test stack and cannot run here, but they are good sources for selectors.

## Evidence

Everything goes to `.claude/verify-evidence/<timestamp>/` (gitignored, never deleted by `down`): numbered screenshots plus `log.txt` (browser errors, `steps finished` or the failure). A proof has: a screenshot before and after the action, the visible result (preview text, toast, row state), and the stored value read with `verify sql`. Exercise the path through the UI, not `/api` calls, and look at the screenshots. The helper hides the Symfony debug toolbar so it neither covers the phone tab bar nor shows in screenshots. Nothing here reaches a real service: sign-in and accounts are local mocks.

## Cleanup

```
.claude/skills/verify-muhmeal/scripts/verify down
```

Runs `docker compose -p verify-muhmeal down -v`: removes the containers, network and database volume of this stack only. `vendor/`, `node_modules/`, `e2e/node_modules/` and `.claude/verify-evidence/` stay. Run it after a failed attempt too.

## Features

Map of every feature and how to reach it: [features/README.md](features/README.md). One file per feature area, plus one journey per feature in `steps/` and `steps/tour.mjs`, which visits every screen, sheet and dialog (`TOUR_ONLY=<id prefix,...>` runs only matching steps).
