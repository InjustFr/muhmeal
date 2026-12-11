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

Preconditions: `verify reset` (a few past meals).

- **Handles.** `meal`, `eater`, `toggle-lines`, `meal-line`, `confirm-delete-meal`, `load-older`; the dialog is `getByRole('alertdialog', { name: 'Delete this meal?' })`.
- **Tour.** Reads the list, folds a meal's ingredients open, opens the delete dialog and cancels, cooks Cheese omelette, deletes that meal with the stock put back and checks Eggs went up.

## Gotchas

- Putting the ingredients back adds exactly what the meal used, so Eggs returns to its earlier value.
- `Load older meals` is not driven: it needs more than thirty days of meals.
