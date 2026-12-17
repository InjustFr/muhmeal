# Settings and Credits

Two pages with no tab, opened from the account menu.

## Sub-features

- `settings` title `Settings`.
- `language` group `Language`: `English`, `Français`. Writes the `locale` cookie and reloads; the whole UI and `<html lang>` change.
- `credits` title `Credits`: the fonts (Fredoka, Nunito), icons (Phosphor Icons) and libraries (Reka UI, Vue, Vue Router, Vue I18n), each a link with author and licence.

## How to get to it (user POV)

- Account menu (round initial, top right), `Settings` or `Credits`. Direct URLs `/settings`, `/credits`.

## Driving it with verify

Preconditions: stack up, signed in as `demo`; the language lives in a `locale` cookie of the browser, not in the database.

- **Open Settings.** `getByRole('button', { name: 'Account menu' }).click()`, then `getByRole('menu').getByRole('menuitem', { name: 'Settings' }).click()`. URL `/settings`, title `Settings`.
- **Switch to French.** `getByRole('button', { name: 'Français' }).click()`. Title `Réglages`, `<html lang="fr">`; the browser's `locale` cookie is `fr` and survives `page.reload()`.
- **Switch back.** `getByRole('button', { name: 'English' }).click()`. Title `Settings`, cookie `en`.
- **Open Credits.** Account menu, menuitem `Credits`. URL `/credits`; links `Fredoka`, `Nunito`, `Phosphor Icons`, `Reka UI`, `Vue`, `Vue Router`, `Vue I18n` are visible.
- **Proof.** `.claude/skills/verify-muhmeal/scripts/verify run .claude/skills/verify-muhmeal/steps/settings-and-credits.mjs` saves `settings-1-english`, `settings-2-french`, `settings-3-credits` and prints `locale cookie after Français: fr` then `locale cookie after English: en`. This feature stores nothing server side: `verify sql "select count(*) from app_user"` returns the same count before and after (`2` on fresh fixtures, plus any member a shell run added).

## Gotchas

- Nothing reaches the database, so the save is proven by the `locale` cookie.
- The language round trip leaves the cookie on `en`; a run that stops halfway leaves it on French.
- Only the title and the language change were checked in French: the rest of the French UI is not driven.
