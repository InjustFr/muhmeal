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

Preconditions: `verify up`. The helper signs in as `demo` through the OIDC mock; `session('sam')` opens another signed-in browser as the second member.

- **Tabs and skip link.** `getByRole('navigation', { name: 'Main' })` links by name; the active tab has the class `shell__tab--active`. Tab once and expect `Skip to content` focused.
- **Account menu.** `getByRole('button', { name: 'Account menu' })`, then `getByRole('menu')` and `menuitem` by name.
- **Tab memory.** Open a recipe, go to Cook, click Recipes: the recipe heading shows.
- **Phone.** `page.setViewportSize({ width: 390, height: 844 })`: the nav bottom edge equals the viewport height.
- **Not found.** `/no-such-page`.
- **Second member.** `session('sam')`, then the account menu reads `Sam`.
- The tour covers all of it except sign out, `Manage account`, the sign-in error page and `no-index`.

## Gotchas

- The sign-out and the sign-in error page are listed but not driven: sign out would end the helper's session, the error page needs a failed sign-in.
- `Manage account` leaves the app for the accounts host: only its presence is checked.
- The dev stack sends no Content-Security-Policy.
