# Recipes

Recipes are lists of ingredients from the pantry. A recipe makes a meal or a prep; each says whether it can be cooked now.

## Sub-features

- `list` title `Recipes`, button `New recipe`, one card per recipe (no action button), `No recipes yet`.
- `page` a recipe: link `All recipes`, title, `Makes <amount> <name>` for a prep, button `Edit`, badge `Prep`.
- `page-lines` section `Ingredients` with a count; each line icon, name, `You have: …` and `Needs: …`; tags `Optional`, `Tracked by hand`, `Using <name>` (a variant stands in).
- `page-notes` `Make <names> first, then everything is there.` with `Make <name>`; `Short on <names>. You can still go ahead: the stock is only an estimate.`
- `page-actions` `Cook it` (meals), `Make it` (preps).
- `page-gone` `This recipe is gone`, `It may have been deleted on another phone.`
- `editor` `New recipe` / `Edit recipe`: back link, `Name`, `It makes` (`A meal`, `A prep`), section `Ingredients` and `Add the ingredients the recipe needs.`
- `editor-line` one ingredient: name, trash (`Remove <name>`), `Amount` / `Some`, stepper (`More <name>`, `Less <name>`) with fraction chips, switch `Optional`.
- `editor-picker` item search under the lines (ingredients only, creates a new ingredient).
- `editor-prep` (preps only) `The ingredient it makes` with `Pick the ingredient it makes` / `Change <name>`, and `Yield` with `Make more`, `Make less` and fractions.
- `editor-errors` red text under the form, e.g. a name already taken, ignoring case.
- `editor-delete` `Delete` with dialog `Delete <name>?` and `The recipe is removed. Your ingredients and past meals stay as they are.`; toast `Recipe deleted`.
- `editor-save` `Save recipe` (disabled until complete); toast `<name> saved`.
- `draft` a half-written new recipe survives a trip to another tab and is cleared once saved.

## How to get to it (user POV)

- Tab `Recipes`, `New recipe`, a card's name, `Edit` on a recipe page.
- `Edit recipe` only from an existing recipe; `The ingredient it makes` and `Yield` only for preps.
- `Make <name>` in a note only appears for a dish whose prep is missing.

## Driving it with verify

Preconditions: `verify reset`, signed in as `demo`.

- **Open the editor.** Recipes tab, `getByRole('link', { name: 'New recipe' }).click()`. Title `New recipe`.
- **Fill it.** `getByLabel('Name', { exact: true }).fill(<dish>)`, then for Eggs, Leeks and Milk: `picker-open`, `getByRole('searchbox', { name: 'Search ingredients' }).fill(<name>)`, click the matching `picker-option`. Three `recipe-line` rows appear.
- **Save.** `getByTestId('save-recipe').click()`. The recipe page opens with the dish as title and the Eggs line shows `You have:`.
- **Back to the list.** Recipes tab. The dish's `recipe-card` carries `Can cook`.
- **Proof.** `.claude/skills/verify-muhmeal/scripts/verify run .claude/skills/verify-muhmeal/steps/recipes.mjs` saves `recipes-1-editor` and `recipes-2-saved`. Then `verify sql "select string_agg(i.name, ',' order by rl.position) from recipe r join recipe_line rl on rl.recipe_id = r.id join item i on i.id = rl.ingredient_id where r.name like 'Leek omelette %' group by r.id order by max(r.created_at) desc limit 1"` returns `Eggs,Leeks,Milk`.

## Gotchas

- Picking Butter makes a card say `Missing 1`: the demo has half a pack and a line defaults to one.
- The journey names its dish `Leek omelette <suffix>`; the Proof query takes the newest.
- Every recipe run adds one until `verify reset`.
- `This recipe is gone` and the name-taken error are listed but not driven.
