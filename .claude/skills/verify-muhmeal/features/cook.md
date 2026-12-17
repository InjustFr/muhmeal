# Cook

The home page. It sorts the recipes by what the stock allows today, and opens the sheet that logs a meal.

## Sub-features

- `log-meal` button `Log a meal`: opens the meal sheet empty (see Meal and prep sheets).
- `empty-no-recipe` `Nothing to cook yet`, `Write your first recipe...`, `Write a recipe` (to `/recipes/new`), when there is no recipe at all.
- `empty-none-ready` `Nothing is ready to cook`, `See all recipes`.
- `ready` section `Ready to cook` with a count: meals that can be made now, each with `Cook it`.
- `preps` section `Preps you can make`: each with `Make it`.
- `later` section `Ready after a prep`: dishes that need a prep first, each with `Make the prep`.
- `card` a recipe card: the name (a link), a summary of its ingredients, chips `Prep`, `Can cook`, `Make <names> first`, `Missing <count>`, and one action button.

## How to get to it (user POV)

- Tab `Cook`, the wordmark, or `/`.
- `Write a recipe` and `See all recipes` only show in their empty states.
- The sections hide when empty. A recipe whose only missing thing is an optional ingredient still counts as ready.

## Driving it with verify

Preconditions: `verify reset` (Pasta al pomodoro and Cheese omelette ready, Seitan a prep you can make, Seitan stew waiting for it), signed in as `demo`.

- **Open Cook.** Land on `/`. `await expect(page.getByRole('heading', { level: 1, name: 'Cook' })).toBeVisible()`. The title shows and the Pasta al pomodoro card carries `Can cook`: `page.getByTestId('recipe-card').filter({ has: page.getByRole('link', { name: 'Pasta al pomodoro', exact: true }) })`.
- **Open the sheet.** Click the card action. `page.getByRole('button', { name: 'Cook it: Pasta al pomodoro' }).click()`. Dialog `Cook Pasta al pomodoro` opens with `Title` prefilled and `Demo` toggled on (`data-state` `on`); the Pasta line previews `3 → 2 packs`.
- **Cook.** `sheet.getByTestId('submit-meal').click()`. `cook-success` shows `Enjoy your meal!` and the toast `Meal logged`.
- **Close and read history.** `sheet.getByRole('button', { name: 'Done' }).click()`, then the `History` tab. The `meal` list shows Pasta al pomodoro.
- **Proof.** `.claude/skills/verify-muhmeal/scripts/verify run .claude/skills/verify-muhmeal/steps/cook.mjs` saves `cook-1-cook-page`, `cook-2-sheet`, `cook-3-success`, `cook-4-history`. Then `verify sql "select name, stock_twelfths from item where name in ('Pasta','Canned tomatoes','Olive oil') order by name"` returns `Canned tomatoes|36`, `Olive oil|10`, `Pasta|24` (Pasta and tomatoes one pack down from 36 and 48; Olive oil, tracked by hand, unchanged) and `verify sql "select count(*) from meal where title = 'Pasta al pomodoro'"` returns `2` (one fixture meal plus this one).

## Gotchas

- Cooking changes stock, so a card can flip from `Can cook` to `Missing`: `verify reset`.
- `Nothing to cook yet` and `Nothing is ready to cook` are listed but not driven: they need no recipes, or no stock, in the shared fixtures.
