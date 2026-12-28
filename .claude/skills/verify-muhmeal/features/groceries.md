# Groceries

One page with two steps, and a put-away page: prepare a list from what is running low, shop it from both phones, put what was bought into the stock.

## Sub-features

- `title` `Groceries`, subtitle `Started by <name>` (shop step), button `Close` (to Pantry).
- `prepare-hint` `What is running low is ticked. Untick what you can skip, add what you fancy.`
- `to-buy` section `To buy` with the number ticked; rows with a checkbox, name and `<amount> left` or the badge `Out`.
- `prepare-empty` `Nothing is running low`.
- `add-item` `Add an item`: the item search (`Search items`, `No item matches` only when nothing can be created, `Add “<name>”`, `Close the search`).
- `start-shopping` `Start shopping` (disabled while nothing is ticked); toast `Shopping trip started`.
- `progress` `<done> of <total> ticked` (shop step).
- `shop-add` button `Add` (item search, can create).
- `tick-rows` big rows by place; ticked rows crossed out, ticks applied at once and shared with the other phone.
- `shop-empty` `The list is empty`.
- `back-home` `Back home`, to Put away.
- `put-away` page `Put away`: `Check what you bought and put it away. The amounts are added to the stock.`, `Back to the list`. The ticked lines follow later ticks and unticks, from this phone or another, at the next refresh; lines added from `Not bought` or `Add anything` stay.
- `bought-lines` each bought item with a stepper (`Buy less <name>`, `Buy more <name>`), fraction chips (`Part of a unit of <name>`) and a preview (`¼ → 1¼`, `0 → 1 tub`, `Nothing added`).
- `nothing-ticked` `Nothing ticked`.
- `not-bought` fold `Not bought (<count>)` / `Hide what was not bought` with `Tick anything you did buy after all.`
- `add-anything` `Add anything`.
- `done` `Done`: adds the amounts to the stock, closes the list, toast `Groceries put away`.

## How to get to it (user POV)

- Pantry, `Go shopping` or the `<count> running low` link.
- While a list is open the Pantry tab leads to the shop step.
- `Back home` leads to Put away; `/groceries/put-away` with no open list goes back to `/groceries`.
- `Not bought` only shows when some ticked suggestions were left unbought.

## Driving it with verify

Preconditions: `verify reset` (no list open, 5 items suggested: Yoghurt out, Cheddar, Leeks, Rice, Toilet paper).

- **Recipe `groceries.mjs`.** Unticks Leeks, starts the trip, ticks Yoghurt and Cheddar, opens Put away (`0 → 1 tub`), finishes and reads Yoghurt up, Leeks unchanged, no `grocery_list` row left.
- **Handles.** `tick-row` (`aria-checked`), `start-shopping`, `progress`, `back-home`, `bought-line`, `bought-preview`, `toggle-unbought`, `put-away-done`, `close-groceries`.
- **Tour.** Reads the prepare step and the picker, then starts a trip, opens the page as `sam` to see the shared list, ticks a row, opens Put away, reads the preview, opens the fold and the picker, finishes.

## Gotchas

- Only one list can be open. A failed run may leave one: `verify reset`.
- The second phone refreshes on focus, online and every minute: the tour only checks that `sam` sees the open list.
- An item stepped down to nothing at put-away adds nothing; not driven.
