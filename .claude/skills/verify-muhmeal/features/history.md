# History

The meals that were cooked or logged, day by day, newest first.

## Sub-features

- `list` title `History`, `No meals yet` when empty.
- `days` sections `Today`, `Yesterday` or a date, with a count.
- `meal-card` type with an icon (`Breakfast`, `Lunch`, `Dinner`, `Snack`) and the name.
- `eaters` small chips with who ate.
- `lines` fold `Ingredients (<count>)` / `Hide ingredients`, then each line with its amount.
- `delete` a trash button `Delete <name>` opens `Delete this meal?` with `“<name>” is removed from the history.`, switch `Put ingredients back` (only when the meal had lines, `Adds what the meal used to the stock again.`), `Cancel`, `Delete`; toast `Meal deleted`.
- `load-older` `Load older meals`, only when more exist (by thirty days).

## How to get to it (user POV)

- Tab `History` (`/history`).
- Meals appear after `Log a meal` or a cook.
- `Load older meals` shows only with more than thirty days of meals.

## Driving it with verify

Preconditions: `verify reset`, signed in as `demo`. The journey creates its own meal first, so it does not depend on the fixture meals.

- **Create a meal.** `getByTestId('log-meal').click()`, fill `Title` with `History brunch <suffix>`, add Eggs through `picker-open` and `picker-option`, `submit-meal`, `Done`. Eggs drops from 96 to 84 twelfths.
- **Open History.** `History` tab. Title `History`; exactly one `meal` with that title and an `eater`.
- **Unfold.** `meal.getByTestId('toggle-lines').click()`. `meal-line` contains `Eggs`.
- **Delete with stock back.** `meal.getByRole('button', { name: 'Delete <title>' }).click()`. `getByRole('alertdialog', { name: 'Delete this meal?' })` shows `Adds what the meal used to the stock again.`; `confirm-delete-meal` click. Toast `Meal deleted`, the meal is gone.
- **Proof.** `.claude/skills/verify-muhmeal/scripts/verify run .claude/skills/verify-muhmeal/steps/history.mjs` saves `history-1-meal-and-lines`, `history-2-delete-dialog`, `history-3-deleted`. Then `verify sql "select count(*) from meal where title like 'History brunch %'"` returns `0` and `verify sql "select stock_twelfths from item where name = 'Eggs'"` returns `96`.

## Gotchas

- The journey logs its own meal so it never deletes a fixture meal.
- Putting the ingredients back adds exactly what the meal used, so Eggs returns to its earlier value.
- `Load older meals` is not driven: it needs more than thirty days of meals.
