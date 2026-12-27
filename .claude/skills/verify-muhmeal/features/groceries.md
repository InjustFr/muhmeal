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
- `put-away` page `Put away`: `Check what you bought and put it away. The amounts are added to the stock.`, `Back to the list`.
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

Preconditions: `verify reset` (no list open, 5 items suggested: Yoghurt out, Cheddar, Leeks, Rice, Toilet paper), signed in as `demo`.

- **Prepare.** Pantry tab, `getByTestId('go-shopping').click()`. `start-shopping` shows; the `tick-row` of Yoghurt has `aria-checked` `true`. Click the Leeks row: `aria-checked` becomes `false`.
- **Start shopping.** `getByTestId('start-shopping').click()`. `progress` shows and the Leeks row is gone.
- **Tick.** Click the Yoghurt and Cheddar rows. `progress` reads `2 of`.
- **Put away.** `getByTestId('back-home').click()`. Page `Put away`; the Yoghurt `bought-line`'s `bought-preview` reads `0 → 1 tub`.
- **Finish.** `getByTestId('put-away-done').click()`. Toast `Groceries put away` and `start-shopping` is back.
- **Proof.** `.claude/skills/verify-muhmeal/scripts/verify run .claude/skills/verify-muhmeal/steps/groceries.mjs` saves `groceries-1-prepare`, `groceries-2-shopping`, `groceries-3-put-away`, `groceries-4-done`. Then `verify sql "select name, stock_twelfths from item where name in ('Yoghurt','Cheddar','Leeks') order by name"` returns `Cheddar|15`, `Leeks|12`, `Yoghurt|12` and `verify sql "select count(*) from grocery_list"` returns `0`.

## Gotchas

- Only one list can be open. A failed run may leave one: `verify reset`.
- The second phone refreshes on focus, online and every minute: the tour only checks that `sam` sees the open list.
- An item stepped down to nothing at put-away adds nothing; not driven.
