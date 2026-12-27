# Outside the browser window

Parts of muhmeal that are not the web page in a desktop browser. None can be driven by this helper; they are listed so the map is complete.

## Sub-features

- `android-app` a WebView shell around the production site: reloads every 5 seconds after a network or 5xx error, flushes cookies on pause, the system Back button goes back, links to other hosts open in the browser.
- `sync` the page refetches all data when the window gets focus, comes back online, or every minute while visible, so two phones converge.
- `no-extras` no notifications, no widget, no service worker, no keyboard shortcuts.
- `fixtures-command` `make fixtures` loads the demo accounts `demo` and `sam` (the verify helper's `up` and `reset` do the same here).

## How to get to it (user POV)

- The Android app is built on the Mac and points at the production site: never at this stack.
- Sync needs two sessions on the same kitchen.

## Driving it with verify

Preconditions: stack up, `verify reset`; nothing here is driven except the second-session view of the open list.

- **Android shell.** Not driven: it is built on the Mac and targets the production site. Missing precondition: a device or emulator pointed at this stack.
- **Sync.** The tour step `second-device-sam` opens `/` and Pantry as `sam` through `session('sam')` and sees the same kitchen's Milk. A true refocus or offline refetch is not driven: missing precondition, a real window focus or network loss.
- **Proof.** Only the second-session view has proof: `TOUR_ONLY=second-device .claude/skills/verify-muhmeal/scripts/verify run .claude/skills/verify-muhmeal/steps/tour.mjs` saves `N-tour-second-device-sam` and `verify sql "select count(*) from app_user"` returns `2` (demo and sam in one kitchen). Everything else is reported as not driven, never as verified through another entry point.

## Gotchas

- Do not point an app at the verify stack: it targets production hosts.
