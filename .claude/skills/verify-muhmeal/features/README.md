# muhmeal verification map

The maintained list of what a muhmeal user can see and do, and how to reach it. Find the word for a part of the UI in the lines below, then open that file. Every file has the four sections Sub-features, How to get to it (user POV), Driving it with verify, Gotchas. Journeys: `steps/<feature>.mjs`.

## Baseline preconditions

- Stack up and `verify doctor` green (see SKILL.md). The app is `http://localhost:21020`.
- Demo fixtures freshly loaded: run `verify reset` before a recipe. Accounts `demo` and `sam` share one kitchen. 20 ingredients and one household item (Toilet paper), recipes Pasta al pomodoro, Cheese omelette, Seitan (a prep) and Seitan stew (needs the prep first), a few past meals, no open grocery list. Five items are running low: Yoghurt (out), Cheddar, Leeks, Rice, Toilet paper.
- Steps sign in as `demo` through the OIDC mock unless you pass another account. `session(name, claims)` opens a second signed-in browser (`session('sam')`).

## Driving conventions

- Start every recipe from the baseline unless its `Preconditions:` say otherwise; run `verify reset` before the next recipe, since each one writes.
- Prefer ARIA roles and accessible names (`getByRole`, `getByLabel`); `data-test` through `getByTestId` only where a role is impractical. Main navigation is `getByRole('navigation', { name: 'Main' })`.
- Every command in a recipe is literal: the Playwright call goes into a steps file as written, and `verify sql '...'` runs as written.
- Each feature has its journey `steps/<feature>.mjs` that runs its recipe in order and carries its save to the database: `.claude/skills/verify-muhmeal/scripts/verify run .claude/skills/verify-muhmeal/steps/<feature>.mjs`. Steps use unique names, so they can be rerun.
- Stock is stored in twelfths of a unit (`stock_twelfths`): 12 is one pack, 6 is a half. The UI shows fractions.
- `steps/tour.mjs` visits every screen and opens every sheet and dialog it can reach (`TOUR_ONLY=<id prefix,...>` runs only matching steps). It changes stock, recipes and meals: `verify reset` after.

## Proof and skip reporting

- Capture the action and its result, not only the last screen: a `shot()` before and after each save.
- A save is proven by a second, read-only view of the stored value: the row from `verify sql`, or the page reloaded. Evidence lands in `.claude/verify-evidence/<timestamp>/`.
- Name the feature file and the entry point used with each proof.
- Report an unreachable path with the command tried and the missing precondition. Never report a skipped entry point as verified through another one.

## Feature entry contract

Each feature file starts with an H1 and one paragraph on what the user sees. Then exactly four H2s, in this order:

1. `Sub-features`: short IDs, one line each.
2. `How to get to it (user POV)`: every entry point.
3. `Driving it with verify`: starts with `Preconditions:`, then labeled bullets `**Action.** what the user does. exact selector or command. What they then see.`, ending with a `**Proof.**` bullet (screenshots and the `verify sql` row).
4. `Gotchas`: traps that waste or invalidate a run, and each path left undriven with its missing precondition.

## Features

- [Shell, navigation, account](./shell-and-navigation.md): skip link, wordmark, Main navigation (Cook, Pantry, Recipes, History), phone tab bar, tab memory, Account menu, Settings, Credits, Manage account, Sign out, toasts, This page wandered off, sign-in, Sign in with duprat.cloud error page.
- [Cook](./cook.md): Log a meal, Ready to cook, Preps you can make, Ready after a prep, recipe cards and chips (Prep, Can cook, Missing, Make first), Cook it, Make it, Make the prep, Nothing to cook yet, Nothing is ready to cook.
- [Meal and prep sheets](./meal-and-prep-sheets.md): Log a meal and Cook sheets (Which meal, Which day, Who ate, Title, Ingredients used), item picker, New ingredient, Enjoy your meal, Make a prep, Amount made, All done.
- [Pantry](./pantry.md): items by place, Go shopping, running low, Show Ingredients or Household, Place filter, Search or add an item, Add item, stepper, Set the stock, stock sheet, New item, Edit item (name, kind, place, unit, Track by hand, Stock alert, Buy in, Variant of), Save & add another, Delete.
- [Groceries](./groceries.md): Prepare (To buy, Add an item, Start shopping), shop (progress, Add, ticks, Back home), Put away (bought amounts, Not bought, Add anything, Done), Close.
- [Recipes](./recipes.md): recipe list, New recipe, recipe page (You have, Needs, Optional, Using, Make first, Short on), editor (A meal or A prep, ingredient lines, Amount or Some, Optional, The ingredient it makes, Yield), Save recipe, Delete, draft.
- [History](./history.md): meals by day, eaters, Ingredients fold, Delete this meal with Put ingredients back, Load older meals.
- [Settings and Credits](./settings-and-credits.md): Language (English, Français), Credits.
- [Outside the browser window](./outside-the-window.md): Android shell, sync between phones, no extras, `make fixtures`.

Not driven anywhere: the sign-in error page, `Manage account`, `Load older meals`, the two empty Cook states, the name-taken and delete-blocked errors, the real offline and refocus sync, the Android app, the French UI beyond the Settings title.

Outside the browser window, not driven: the Android shell (a WebView of the production site, built on the Mac, never pointed at this stack), true refocus and offline sync between two phones (the groceries tour only checks that `sam` sees the open list), `make fixtures` (`verify up` and `verify reset` do the same here). Out of scope: the `android/` build.
