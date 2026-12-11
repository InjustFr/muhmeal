# Settings and Credits

Two pages with no tab, opened from the account menu.

## Sub-features

- `settings` title `Settings`.
- `language` group `Language`: `English`, `Français`. Writes the `locale` cookie and reloads; the whole UI and `<html lang>` change.
- `credits` title `Credits`: the fonts (Fredoka, Nunito), icons (Phosphor Icons) and libraries (Reka UI, Vue, Vue Router, Vue I18n), each a link with author and licence.

## How to get to it (user POV)

- Account menu (round initial, top right), `Settings` or `Credits`. Direct URLs `/settings`, `/credits`.

## Driving it with verify

Preconditions: stack up.

- **Language.** `getByRole('button', { name: 'Français' })`, then the heading `Réglages` and `html[lang=fr]`; `English` goes back.
- **Credits.** Links by exact name.
- The tour covers both pages and the language round trip.

## Gotchas

- The language round trip leaves the cookie on `en`; a run that stops halfway leaves it on French.
- Only the title and the language change were checked in French: the rest of the French UI is not driven.
