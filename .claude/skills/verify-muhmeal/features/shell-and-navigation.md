# Shell, navigation, account

What surrounds every signed-in page: the header, the four tabs, the account menu, the toasts, the not-found page and the sign-in.

## Sub-features

- `skip-link` `Skip to content`, shown when keyboard focus reaches it first.
- `wordmark` `muhmeal` with a pot icon, links to Cook.
- `tabs` the navigation `Main` with `Cook` (`/`), `Pantry` (`/pantry`, stays lit on the Groceries pages), `Recipes` (`/recipes`), `History` (`/history`). A bottom bar on a phone, a left rail from 48rem.
- `tab-memory` a tab reopens the last page you had in it (Recipes then a recipe, Cook, Recipes again: the recipe).
- `kept-alive` pages stay alive when left, so scroll and half-filled forms survive a trip to another tab.
- `kept-focus` the keyboard focus follows what is done: to the next control when one is removed, back to the opener when a sheet closes, to the page after a link.
- `account-menu` round button `Account menu` (your initial), top right: your name and e-mail, `Settings`, `Credits`, `Manage account` (opens the duprat.cloud account, only when the session has its address) and `Sign out`.
- `toasts` bottom right (above the tab bar on a phone), green for success and red for error, with `Close`.
- `not-found` any unknown address: `This page wandered off`, `The link may be out of date.`, `Back to the kitchen`.
- `sign-in` signed-out visitors are sent to the duprat.cloud account, then back to Cook. A new account joins the kitchen as a member.
- `sign-in-error` page `Sign in` with the red message from the server, `muhmeal uses your duprat.cloud account, the same one as every duprat.cloud app.` and `Sign in with duprat.cloud`.
- `sign-out` `Sign out` also ends the duprat.cloud session.
- `no-index` `robots.txt` disallows everything and pages carry `noindex`.

## How to get to it (user POV)

- Everything but the sign-in error page needs a signed-in session. The tab bar and the account menu are on every page.
- Settings and Credits have no tab: only the account menu opens them.
- `Manage account` only shows when the session carries an accounts address.
- The sign-in error page shows after a failed sign-in or too many tries.

## Driving it with verify

Preconditions: `verify up`, `verify reset`, signed in as `demo`. The journey signs a new member in through a second browser (`session`).

- **Skip link.** On Cook press Tab. `await page.keyboard.press('Tab')`. `getByRole('link', { name: 'Skip to content' })` is focused.
- **Tabs.** Click Pantry, Recipes, History, Cook in `getByRole('navigation', { name: 'Main' })`. Each level-1 heading matches its tab name.
- **Tab memory.** Open a recipe card link under Recipes, go to Cook, click Recipes. The recipe heading shows again, not the list.
- **Account menu.** `getByRole('button', { name: 'Account menu' }).click()`. `getByRole('menu')` has menuitems `Settings`, `Credits`, `Sign out`.
- **Phone.** `page.setViewportSize({ width: 390, height: 844 })`, reload. The Main navigation's bottom edge equals 844 (bottom tab bar).
- **Not found.** `await page.goto('/no-such-page')`. `This page wandered off` shows; the link `Back to the kitchen` returns to Cook.
- **New member.** `session('fern-<suffix>', { email: 'fern-<suffix>@verify.test', name: 'Fern <suffix>' })`. The new account lands on Cook.
- **Sign out.** As that member click `Account menu` then menuitem `Sign out`. The browser ends on the mock (`input[name="username"]` visible; the app redirects a signed-out visitor to authorize).
- **Proof.** `.claude/skills/verify-muhmeal/scripts/verify run .claude/skills/verify-muhmeal/steps/shell-and-navigation.mjs` saves `shell-1-tabs`, `shell-2-account-menu`, `shell-3-phone`, `shell-4-not-found-and-back`. Then `verify sql "select account_id, email from app_user where email like 'fern-%@verify.test' order by created_at desc limit 1"` returns `fern-<suffix>|fern-<suffix>@verify.test`, the same suffix the run printed after `stored new member`.

## Gotchas

- Sign out is driven on a throwaway member's own browser, never the helper's session. The sign-in error page is not driven: it needs a failed sign-in.
- The server answers an unknown address with 200: the Vue router draws `This page wandered off`, so check the text, not the status.
- Every run adds a `fern-<suffix>@verify.test` member until `verify reset`.
- `Manage account` leaves the app for the accounts host: only its presence is checked.
- The dev stack sends no Content-Security-Policy.
