---
name: verify-muhmeal-invariants
description: Checks muhmeal's hardest promises - what a recipe is said to need is true, cooking it is accepted, the stock always adds up, and a tick on the grocery list stays as tapped. Run it before finishing any change to Planner, Plan, recipes, preps, optional lines, variants, the cooking sheet (lines.js), meals, stock quantities, the grocery list, put-away, or the refresh that follows every write.
---

# Verify muhmeal's invariants

```sh
.claude/skills/verify-muhmeal-invariants/run
```

About 30 seconds. It needs Docker. It starts its own Postgres with no published port, and removes it at the end. One part only: `run planner`, `run sheet` (runs the planner first), `run ledger`, `run ticks`. On a fresh checkout, the first run also installs `vendor/`. Inputs are generated from a fixed seed, printed in the output; `SEED=7 run` tries another.

- `ok`: the promise held in every case tried.
- `KNOWN`: broken today by a bug listed below. The run still passes.
- `FAIL`: something changed. Either a promise broke, or a known bug no longer happens.

## What is checked

| Part | Promise | Harm if it breaks | How far it looks |
| --- | --- | --- | --- |
| `planner` | A recipe shown as makeable is; the preps it lists get it there; an optional ingredient never blocks it. C4 and C4b of `docs/business/cooking.md`. | Cooking starts and something is missing, or a dish that could be cooked is hidden. | 60,000 generated kitchens of 3 to 6 items and up to 4 preps, on the real `Planner`, in memory. |
| `sheet` | The sheet of a makeable recipe takes what the planner counted on, and is accepted. C10 and C11. | Logging dinner is refused, or the stock goes wrong. | 10,000 of those recipes, through the real `lines.js` and the real `Meal::log()`. |
| `ledger` | The stock is what the actions add up to; a refused action changes nothing; the screen gets back what is stored. P5, P16, C11 to C13, G2, G10, G12. | The pantry is wrong, and nobody knows why. | 20 histories of 60 actions through the real HTTP requests and Postgres, against a simple reference kept in the check. |
| `ticks` | The grocery row ends as the last tap says. G6 of `docs/business/groceries.md`. | Something is not bought. | Every pair of ticks and unticks, the first request stopped before each of its SQL statements. |

What it does not cover: two people changing the same thing within milliseconds (accepted: P14, C16, G13), sign-in, the screens themselves, and which foods are suggested.

## Does a change touch it?

| Changed code | Part |
| --- | --- |
| `Planner`, `Plan`, `Recipe`, `RecipeLine`, `Item::family()` | `planner`, `sheet` |
| `assets/vue/cooking/lines.js`, `RecipeView`, `RecipeLineView`, `Portion`, `Meal::log()` | `sheet` |
| any handler under `src/Application/Stock`, `Cooking` or `Groceries`, `Item`, `Quantity`, `Meal`, `MealLine`, `GroceryList`, `RefreshAfterWrite`, `ApiPreload`, a migration | `ledger` |
| `TickGroceryItemHandler`, `GroceryItem::tick()`, `useGroceryTicks.js` | `ticks` |

Last confirmed against commit `54aceb3`. To see what moved since:

```sh
git diff --stat 54aceb3 -- src assets/vue/cooking assets/vue/composables migrations
```

Move that commit only after you have read that diff and checked that the actions, the rules and the sheet still describe the code. A green run alone is not enough: a new action is not covered until the ledger plays it.

## Known bugs

- **M1** An optional ingredient hides a recipe that could be cooked. `Planner` takes the lines in order, so an optional line may use up the variant, or the ingredient of a prep, that a later line needs. Smallest case: 5 frozen zucchini in stock, no zucchini; the dish takes 5 frozen zucchini (optional), then 3 zucchini. Breaks C4. Fix: in `plan()` and `make()`, take the optional lines last. Tried on the real `Planner`: M1 stopped.
- **M2** After making the prep the app listed, the recipe becomes missing instead of makeable. The planner shares the stock out again and this time gives an ingredient to another line, prep or "some". Breaks C4b. About 1 recipe in 100 among those that wait for a prep with variants or optional lines; none among plain ones.
- **M3** The cooking sheet is refused, "listed twice". When one item covers two lines (zucchini by frozen zucchini, and frozen zucchini itself), `linesFromRecipe()` sends it twice, and `Portion::assertDistinct()` refuses the meal. The same happens with a prep. Breaks C11. Fix: merge the lines of the same item.
- **M4** Tick then untick quickly on a bad connection: the row stays ticked. `useGroceryTicks` sends both requests without waiting, the second reads the row before the first is saved, sees nothing to change and saves nothing. Breaks G6. Fix: send the next tap of a row once the last one is answered. It is shown in the real handler, with a pause put between its SQL statements; it was not seen on a phone.

When you fix one, the run says FAIL with "right in every case now". Take it off `KNOWN` at the top of the check, and delete it here. M4 fixed in the browser will not show in `ticks`, which only plays the handler: move the check to the new code then.

## Reading a FAIL

- **planner**: "a=0 bag, c=3 bag variant of a; the dish takes 3 c (optional) + 2 a". Stock first, then preps, then the dish; amounts in twelfths of a unit. Take the lines in order by hand with C4 next to you. If your answer is the app's, the check is wrong.
- **sheet, "takes what the app counted on"**: `lines.js` and `Planner::deducts()` disagree about which lines count. One of them changed alone.
- **ledger, "leaves … where … is right"**: the last four requests are printed. Read the rule of the last one in `docs/business/`: if the rule changed, the reference in the `switch` of `checks/ledger.php` must follow; if not, it is a bug. "Should be accepted, and answers 422" with a rule that did change: rewrite `$legal` of that action.
- **ledger, "came back as … but it is"**: the write answered before it was saved, or the refresh reads something that was changed in memory only. Always a real bug.
- **ledger, "a refused action changes nothing"**: something is saved before a rule is checked. Always a real bug.
- **ticks**: the first line must never fail. The second is M4.

A failure that comes with one seed and not another is still real: run that seed again.

Never loosen a promise, add to `KNOWN`, or drop an action to get a pass, unless `docs/business/` says the new behaviour is right.

## When a change is intended

- A new action on stock, recipes, meals or the list: one more `case` in `checks/ledger.php`, with `$call` (the request), `$legal` (does the rule allow it) and what it does to `$next`.
- A new screen refreshed after a write: add its address to `$screens`.
- A change in how lines are covered: change `docs/business/cooking.md`, then `$deductions` in `checks/planner.php`. It repeats the rule on its own, so never call `Planner` from it.

Before you trust a change to a check, break the real code once, see FAIL, and put it back. These breaks were seen to fail:

| Break | Part that fails |
| --- | --- |
| stock not used up, an amount one too low, preps ignored, optional lines counted as missing in `Planner` or `Plan` | `planner` |
| the variant, or the optional line out of stock, forgotten in `lines.js` | `sheet` |
| no floor at zero in `Quantity::minus()`, a double give-back in `MealLine`, a `commit()` forgotten or done too early, variants of variants | `ledger` |
| `GroceryItem::tick()` as a toggle | `ticks`, `ledger` |

## Left out, and why

- **Two phones at once**: written down as accepted in P14, C16 and G13.
- **The same meal sent twice**: the app never resends by itself, so it takes a second tap after a lost answer. Nothing in the rules promises otherwise.
- **Suggestions and dates of the history**: short rules, held by unit tests.
- **Very long prep chains**: the planner could get slow, but a kitchen never has that many. The `planner` part fails past one second.
- **The line previews of the sheet**: display only.
