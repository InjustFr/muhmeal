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

Preconditions: `verify reset` (Pasta al pomodoro and Cheese omelette ready, Seitan a prep you can make, Seitan stew waiting for it).

- **Recipe `cook-recipe.mjs`.** Cooks Pasta al pomodoro end to end and reads Pasta, Canned tomatoes and Olive oil in the database (`stock_twelfths`): Pasta and tomatoes go down, Olive oil (tracked by hand) does not.
- **Cards.** `getByTestId('recipe-card')` filtered by the name link; the action is `getByRole('button', { name: 'Cook it: <recipe>' })`, `Make it: <prep>` or `Make the prep: <dish>`; `getByTestId('recipe-action')` is the generic handle.
- **Tour.** Reads the three section titles, the chips and the three action buttons.

## Gotchas

- Cooking changes stock, so a card can flip from `Can cook` to `Missing`: `verify reset`.
- `Nothing to cook yet` and `Nothing is ready to cook` are listed but not driven: they need no recipes, or no stock, in the shared fixtures.
