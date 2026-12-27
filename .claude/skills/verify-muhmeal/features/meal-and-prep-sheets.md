# Meal and prep sheets

The sheets that slide up from the bottom to log a meal, cook a recipe or make a prep, with the shared ingredient picker.

## Sub-features

- `log-sheet` dialog `Log a meal` (empty), `Cook <recipe>` (from a recipe card or page).
- `meal-type` `Which meal`: `Breakfast`, `Lunch`, `Dinner`, `Snack`; the one matching the time of day starts selected (5 to 11 Breakfast, 11 to 15 Lunch, 15 to 18 Snack, else Dinner).
- `meal-day` `Which day`: `Today`, `Yesterday`, `Another day` (date field with `Open the calendar`, `Previous month`, `Next month`, `Clear the date`).
- `eaters` `Who ate`: one toggle per kitchen member (`Demo`, `Sam`), several allowed, all on at the start.
- `title` `Title` with `Optional when you list ingredients.` and the placeholder `Takeaway pizza, leftovers…`.
- `used-lines` `Ingredients used`: a line per ingredient with trash (`Remove <name>`), stepper (`Less <name>`, `More <name>`), a preview of the stock after (`3 → 2 packs`, flagged when short) and `Not deducted` when the amount is 0; `No ingredient yet. Add what you used, or just give the meal a title.` when empty.
- `ingredient-picker` button `Add ingredient` opens a search `Search ingredients`: rows with place icon, name and `<amount> left`, `No ingredient matches` (only when nothing can be created), `Add “<name>”` to create one (opens the sheet `New ingredient`, without the kind chips and without `Save & add another`).
- `submit` `Log meal` (`Cook it` from a recipe), disabled until the meal has a title or an ingredient and an eater.
- `cooked` after saving: the pot and the used ingredients ticking down, `Enjoy your meal!`, `Done`, toast `Meal logged`.
- `prep-sheet` dialog `Make <prep>`: `Makes` (the output name), `Amount made` with `Make less` / `Make more` and a preview (`0 → 1 bag`), `Ingredients used`, button `Make it`, then `All done!` and `Done`; toast `<name> made`.

## How to get to it (user POV)

- `Log a meal` on Cook (empty sheet).
- `Cook it: <recipe>` on a Cook or Recipes card, or `Cook it` on a recipe page (sheet filled from the recipe).
- `Make it` or `Make the prep` on a Cook card, `Make it` on a prep's page, `Make <prep>` in the note of a dish that needs it.
- The picker is also on Groceries (`Add an item`, `Add`, `Add anything`) and in the recipe editor.

## Driving it with verify

Preconditions: `verify reset` (Eggs at 96 twelfths, Seitan at 0), signed in as `demo`; accounts `demo` and `sam` are the two eaters.

- **Open the empty sheet.** `page.getByTestId('log-meal').click()`. Dialog `Log a meal` opens and `submit-meal` is disabled.
- **Fill it.** Click `Breakfast` and `Yesterday`, `getByLabel('Title').fill(<title>)`, `picker-open`, `getByRole('searchbox', { name: 'Search ingredients' }).fill('Eggs')`, click the first `picker-option` with Eggs, then click `Sam` to switch that eater off (`data-state` `off`). `submit-meal` becomes enabled.
- **Log it.** `submit-meal` click. `cook-success` shows; `Done` closes the sheet.
- **See it.** `History` tab. One `meal` with the title and a single `eater` `Demo`.
- **Make a prep.** Cook tab, `getByRole('button', { name: /^Make it: Seitan$/ }).click()`. Dialog `Make Seitan` shows `prep-preview`; `submit-prep` click shows `All done!`; `Done` closes it.
- **Proof.** `.claude/skills/verify-muhmeal/scripts/verify run .claude/skills/verify-muhmeal/steps/meal-and-prep-sheets.mjs` saves `log-meal-1-sheet`, `log-meal-2-history`, `prep-1-sheet`, `prep-2-all-done`. Then `verify sql "select type, eaten_on = current_date - 1, (select count(*) from meal_line where meal_id = meal.id) from meal where title like 'Late brunch %' order by eaten_on desc, id desc limit 1"` returns `breakfast|t|1`, `verify sql "select stock_twelfths from item where name = 'Eggs'"` returns `84` and `verify sql "select stock_twelfths from item where name = 'Seitan'"` returns `12`.

## Gotchas

- The success list counts down while the sheet animates: read the stock from the database.
- Both eaters are on by default; switching one off shows `data-state="off"`.
- Cook and Make change shared stock: `verify reset` before the next recipe.
- The `eaten_on` day is compared with the database date: a run around midnight UTC can disagree with the app's Europe/Paris day.
