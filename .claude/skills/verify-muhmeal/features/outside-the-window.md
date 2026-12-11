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

- Sync is only partly visible: the tour opens the groceries page as `sam` in a second browser and sees the open list. A true refocus or offline test is not driven.
- The Android shell is not driven.

## Gotchas

- Do not point an app at the verify stack: it targets production hosts.
