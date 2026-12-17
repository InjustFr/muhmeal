# Pantry

The kitchen's stock, by place, with a stepper to count and sheets to add, edit, set and delete items.

## Sub-features

- `go-shopping` button `Go shopping` (to Groceries).
- `running-low` link `<count> running low` (hidden at 0), to Groceries.
- `kind-switch` group `Show`: `Ingredients`, `Household`.
- `place-switch` group `Place` (Ingredients only): `All`, `Fridge`, `Freezer`, `Pantry`, `Home`.
- `search` searchbox `Search or add an item`; Enter adds when no item matches the name exactly.
- `add-named` button `Add “<name>”`, while the typed name matches nothing: opens `New item`.
- `empty` `The shelves are bare`; `no-match` `Nothing here`.
- `sections` places in turn (`Fridge`, `Freezer`, `Pantry`, `Home`), then `Household`, with counts; in-stock items first, `Out` items dimmed last.
- `row` place icon, name (button `<name> (edit)`), badge `Out` or `Low`, the amount as a button `Set the stock of <name>`, and the stepper `One less <name>`, `One more <name>` (one unit, applied at once, sent as a relative change).
- `stock-sheet` `How much <name>?`: a summary, `Whole units` stepper, `And a bit more` fraction chips, `Set stock` (the only absolute write).
- `item-sheet` `New item` / `New ingredient` / `Edit item`: `Name`, `What it is` (`Ingredient`, `Household item`), `Where it lives` (not for household), `Counted in` (unit select: piece, bottle, jar, pack, bag, box, carton, can, tub), `How much do you have?` with `Units in stock`, `More in stock`, `Less in stock` and fraction chips (new only), `Track by hand` (`Cooking won't deduct it.`), `Stock alert` (switch, on for a new item) with `Running low at`, `Buy in` (months, `All year`, `Never`), `Variant of`.
- `item-footer` `Delete` (edit only, dialog `Delete <name>?` with `The item and its stock are removed. This cannot be undone.`), `Save & add another` (new only, not in pickers), `Save`; toast `<name> added`.
- `name-taken` `There is already an item called “<name>”.`, ignoring case.
- `delete-blocked` an ingredient used by a recipe cannot be deleted; the message names the recipe.

## How to get to it (user POV)

- Tab `Pantry` (`/pantry`). Opens at the last page of the tab: Groceries while a trip is open.
- Tap a name for the item sheet, the amount for the stock sheet.
- The item sheet for new items opens from `Add “<name>”`; in pickers from `Add “<name>”` as `New ingredient`.
- `Running low at` shows only with `Stock alert` on; `Buy in` months show once `Never` is off.
- `Household` hides places, `Track by hand`, `Buy in` and `Variant of`.

## Driving it with verify

Preconditions: `verify reset` (20 ingredients, Toilet paper the household item, 5 running low), signed in as `demo`.

- **Open Pantry.** Click the Pantry tab. Title `Pantry`; `getByTestId('running-low')` reads `running low`.
- **Add an item by name.** `getByRole('searchbox', { name: 'Search or add an item' }).fill(<name>)`, then `getByRole('button', { name: 'Add “<name>”' }).click()`. Dialog `New item` opens with `Name` prefilled.
- **Fill the sheet.** Click `Fridge`, open `getByRole('combobox', { name: 'Counted in' })` and pick option `carton`, click `Less in stock` (down to zero), click `Save`. The sheet closes and the row appears: `getByTestId('item-row')` holding the `<name> (edit)` button.
- **Step up twice.** Click `One more <name>` twice. The amount button `Set the stock of <name>` reads `2 cartons`.
- **Proof.** `.claude/skills/verify-muhmeal/scripts/verify run .claude/skills/verify-muhmeal/steps/pantry.mjs` saves `pantry-1-list` and `pantry-2-added-and-stepped`. Then `verify sql "select location, unit, stock_twelfths from item where name like 'Oat drink %' order by created_at desc limit 1"` returns `fridge|carton|24`.

## Gotchas

- The stepper writes after a short delay: poll the database rather than read it right after the click.
- Two quick taps on the stepper go out as one change.
- The minus never goes below zero.
- Stock is in twelfths: 12 is one unit.
- Variants and a real `Buy in` save are not driven to the end; the name-taken and delete-blocked messages are listed but not driven.
