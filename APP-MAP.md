# muhmeal app map

Where each thing you can see or click in muhmeal lives in the code. muhmeal is a shared kitchen manager for two people: stock in the fridge, freezer and pantry, recipes that can be cooked right now, a meal history and a grocery trip (prepare, shop, put away). Read this map when someone names a part of the UI ("the Cook it button", "the card on Cook", "the stepper on a pantry row"), then open only the file in that row.

**Any change to the UI updates this file in the same commit** (rule in [CLAUDE.md](CLAUDE.md)).

## How to read it

- Paths are relative to `assets/vue/`, unless they start with `assets/`, `templates/`, `src/` or `android/`.
- `t:pantry.sheet.name` is a translation key, written as the code passes it to `t()`. Search the key in the file named in the same row. The English text is in `i18n/en/<first part of the key>.json`.
- Words in **bold** are the words on screen, in English.
- `name` in backticks (a function, prop, ref or CSS class) is greppable in the file named in the same row.
- `data-test="x"` is the hook the Playwright specs use; search `data-test="x"` to land on the markup.
- Every page and component is a `.vue` file in `pages/` or `components/<area>/`. A page owns its data; sheets and rows get it as props.

Not in the map? Grep the English text in `i18n/en/` (`grep -rn "Running low" assets/vue/i18n/en`), take the key (file name plus path inside it), then grep that key in `assets/vue`. From a French label, find it in `i18n/fr/` first; the keys are the same.

## Contents

1. [Words for things](#words-for-things)
2. [The frame](#the-frame): header, navigation, account menu, toasts
3. [Cook](#cook)
4. [Pantry](#pantry)
5. [Groceries](#groceries): prepare, shop, put away
6. [Recipes](#recipes): list, one recipe, editor
7. [History](#history)
8. [Settings, Credits, not found](#settings-credits-not-found)
9. [Sign-in and server pages](#sign-in-and-server-pages)
10. [Sheets and dialogs](#sheets-and-dialogs)
11. [Shared building blocks](#shared-building-blocks)
12. [Outside the window](#outside-the-window): Android shell, sync
13. [From a button to the backend](#from-a-button-to-the-backend)

## Words for things

| You may say | It is | Start at |
| --- | --- | --- |
| home, what can I cook, ready list | Cook page | `pages/CookPage.vue` |
| fridge, freezer, stock, shelves, inventory, items | Pantry page | `pages/PantryPage.vue` |
| shopping list, shopping, grocery list | Groceries page (prepare step, then shop step) | `pages/GroceriesPage.vue` |
| after shopping, unpack, bought | Put away page | `pages/PutAwayPage.vue` |
| recipe card, tile | One recipe in a list | `components/cooking/RecipeCard.vue` |
| prep, homemade, sauce, batch | A recipe that makes an ingredient (not a meal) | `pages/RecipeEditPage.vue` (kind), `components/cooking/PrepSheet.vue` |
| log a meal, free meal, takeaway | The meal sheet opened without a recipe | `components/cooking/MealSheet.vue` |
| the pot, steam, success screen | "Enjoy your meal!" animation | `components/cooking/CookSuccess.vue` |
| bottom sheet, drawer, slide-up form | Sheet | `components/ui/BottomSheet.vue` |
| plus/minus, counter, quantity | Stepper | `components/pantry/QuantityStepper.vue` |
| quarter, half, fraction chips | Fraction chips | `components/pantry/FractionChips.vue` |
| pills, segmented buttons, filter chips | Chip group | `components/ui/ChipGroup.vue` |
| "Add item" search box, item search | Item picker | `components/pantry/ItemPicker.vue` |
| tick row, checkbox row | Grocery tick row | `components/groceries/TickRow.vue` |
| running low, low stock, suggested | Item at or under its alert level; counts on Pantry, pre-ticks on Groceries | `components/pantry/ItemRow.vue`, `components/groceries/GroceryPrepare.vue` |
| avatar, account, profile | Account menu | `components/nav/AccountMenu.vue` |
| tab bar, bottom nav, left rail | Navigation | `layouts/AppShell.vue` |
| popup, snackbar, notification | Toast | `components/ui/ToastHost.vue` |
| delete confirmation | Confirm dialog | `components/ui/ConfirmButton.vue`, `components/cooking/DeleteMealDialog.vue` |
| household item, non-food | Item of kind `household` (no place, not in recipes) | `components/pantry/ItemSheet.vue` |
| track by hand, manual | Item cooking never deducts | `components/pantry/ItemSheet.vue` |
| variant | An ingredient that can stand in for another | `components/pantry/ItemSheet.vue` (**Variant of**) |

## The frame

Routes: `assets/router.js` (one `routes` array; the last entry `/:path(.*)*` is the not-found page). Navigation entries: `TABS` in `layouts/AppShell.vue`. The SPA is mounted by `assets/app.js` into `templates/app.html.twig`.

`layouts/AppShell.vue` wraps every signed-in page.

| On screen | File and anchor | Logic |
| --- | --- | --- |
| **Skip to content** link (shows on keyboard focus) | `layouts/AppShell.vue` `t:nav.skip` | |
| Wordmark **muhmeal** with a pot icon, links to Cook | `layouts/AppShell.vue` `shell__brand` | |
| Tab **Cook** `/` | `layouts/AppShell.vue` `t:nav.cook` | `TABS` |
| Tab **Pantry** `/pantry`; stays lit on `/groceries` pages | `layouts/AppShell.vue` `t:nav.pantry` | `also` in `TABS` |
| Tab **Recipes** `/recipes` | `layouts/AppShell.vue` `t:nav.recipes` | `TABS` |
| Tab **History** `/history` | `layouts/AppShell.vue` `t:nav.history` | `TABS` |
| Tabs are a bottom bar on a phone and a left rail from 48rem wide | `layouts/AppShell.vue` `shell__nav` | CSS in the same file |
| A tab reopens the last page you had in it | `layouts/AppShell.vue` | `lastVisited`, `tabTarget` |
| Pages stay alive when you leave them (scroll and form state kept) | `layouts/AppShell.vue` | `KeepAlive` |
| Round avatar with your initial, top right | `components/nav/AccountMenu.vue` `data-test="account-menu"`, `t:nav.account` | `session.displayName` from `composables/useSession.js` |
| Menu head: your name and email | `components/nav/AccountMenu.vue` `account-menu__identity` | |
| Menu: **Settings** `/settings` | `components/nav/AccountMenu.vue` `t:nav.settings` | |
| Menu: **Credits** `/credits` | `components/nav/AccountMenu.vue` `t:nav.credits` | |
| Menu: **Manage account** (only when the page session has `accountsUrl`), opens the duprat.cloud account | `components/nav/AccountMenu.vue` `t:nav.manageAccount` | |
| Menu: **Sign out**, posts a hidden form to `/logout` with the CSRF token | `components/nav/AccountMenu.vue` `t:nav.signOut` | `src/Presentation/Web/Security/LogoutController.php` |
| Toasts, bottom right (above the tab bar on a phone), green bar for success and red for error, **Close** button | `components/ui/ToastHost.vue` `data-test="toast"`, `t:ui.toast.label` | queue in `composables/useToast.js` (`push`, `attempt`, `dismiss`) |

`useToast().attempt(action, message)` runs a write, shows `message` on success and the error text on failure. Most buttons in this map go through it.

## Cook

Route `/`, page `pages/CookPage.vue`. Data: `GET /api/recipes`.

| On screen | File and anchor | Logic |
| --- | --- | --- |
| Title **Cook** and the button **Log a meal** | `pages/CookPage.vue` `data-test="log-meal"`, `t:cook.logMeal` | `logMeal` opens the meal sheet empty |
| Empty state **Nothing to cook yet** with **Write a recipe** (to `/recipes/new`), shown when there is no recipe at all | `pages/CookPage.vue` `t:cook.empty.title` | |
| Empty state **Nothing is ready to cook** with **See all recipes** | `pages/CookPage.vue` `t:cook.noneReady.title` | |
| Section **Ready to cook** with a count: meals you can make now, each with **Cook it** | `pages/CookPage.vue` `t:cook.ready` | `meals`; `cook` opens `MealSheet` filled from the recipe (`linesFromRecipe` in `cooking/lines.js`) |
| Section **Preps you can make**: each with **Make it** | `pages/CookPage.vue` `t:cook.preps` | `preps`; `make` opens `PrepSheet` |
| Section **Ready after a prep**: each with **Make the prep** | `pages/CookPage.vue` `t:cook.later` | `later`; opens `PrepSheet` for the first prep the recipe needs |
| A recipe card (name link, summary, chips, action button) | `components/cooking/RecipeCard.vue` `data-test="recipe-card"` | summary text from `cooking/recipe.js` |
| Card chips: **Prep**, **Can cook**, **Make {names} first**, **Missing {count}** | `components/cooking/RecipeCard.vue` `t:recipes.badge.prep`, `t:recipes.status.ready`, `t:recipes.status.prepFirst`, `t:recipes.status.missing` | status comes from the API (`makeable`, `missing`, `preps`) |
| Card action button `data-test="recipe-action"` | `components/cooking/RecipeCard.vue` | emits `act`; the page decides |
| Meal sheet (cook or log) | `components/cooking/MealSheet.vue` | see [Sheets and dialogs](#sheets-and-dialogs) |
| Prep sheet | `components/cooking/PrepSheet.vue` | see [Sheets and dialogs](#sheets-and-dialogs) |

Which list a recipe lands in is decided in `CookPage.vue` (`meals`, `preps`, `later`), from `makes`, `makeable` and `missing` sent by the backend (`Domain\Cooking\Planner`).

## Pantry

Route `/pantry`, page `pages/PantryPage.vue`. Data: `GET /api/items`.

| On screen | File and anchor | Logic |
| --- | --- | --- |
| Title **Pantry** and the button **Go shopping** (to `/groceries`) | `pages/PantryPage.vue` `data-test="go-shopping"`, `t:pantry.groceries` | |
| Link **{count} running low** (hidden when 0), to `/groceries` | `pages/PantryPage.vue` `data-test="running-low"`, `t:pantry.low` | `runningLow` counts items with `suggested` |
| Switch **Ingredients** / **Household** | `pages/PantryPage.vue` `t:pantry.kinds.label` | `kind`, `kindOptions`; icons in `pantry/locations.js` |
| Switch **All** / **Fridge** / **Freezer** / **Pantry** / **Home** (only on Ingredients) | `pages/PantryPage.vue` `t:pantry.location.label` | `place`, `placeOptions` |
| Search field **Search or add an item**; Enter adds when there is no exact match | `pages/PantryPage.vue` `t:pantry.search.placeholder` | `query`, `nameMatches` in `pantry/search.js` |
| Button **Add “{name}”** (appears while the typed name matches nothing exactly) | `pages/PantryPage.vue` `data-test="add-named"`, `t:pantry.search.add` | `addNamed` opens `ItemSheet` with the name |
| Empty state **The shelves are bare** | `pages/PantryPage.vue` `t:pantry.empty.title` | |
| Empty state **Nothing here** (filter or search matches nothing) | `pages/PantryPage.vue` `t:pantry.noMatch.title` | |
| Sections by place (**Fridge**, **Freezer**, **Pantry**, **Home**) then **Household**, with counts; items in stock first, **Out** items last | `pages/PantryPage.vue` | `groups`, `inStockFirst` |
| An item row: place icon, name, badge, stepper | `components/pantry/ItemRow.vue` `data-test="item-row"` | |
| Row badges **Out** and **Low** | `components/pantry/ItemRow.vue` `t:pantry.badge.out`, `t:pantry.badge.low` | `item.out`, `item.runningLow` |
| Tap the name: edit the item | `components/pantry/ItemRow.vue` `row__name`, `t:pantry.row.edit` | emits `edit`; page `edit` opens `ItemSheet` |
| Minus and plus buttons: one unit less or more, applied at once, sent as a relative change | `components/pantry/ItemRow.vue`, `components/pantry/QuantityStepper.vue` `t:pantry.row.decrease`, `t:pantry.row.increase` | `move` goes to `adjustments.move` in `composables/useStockAdjustments.js` (`POST /api/items/{id}/adjust`) |
| Tap the amount (for example **1¼**): set an exact stock | `components/pantry/ItemRow.vue` `row__quantity`, `t:pantry.row.setStock` | emits `stock`; page `setStock` opens `StockSheet` |
| Item sheet (create and edit) | `components/pantry/ItemSheet.vue` | see [Sheets and dialogs](#sheets-and-dialogs) |
| Stock sheet | `components/pantry/StockSheet.vue` | see [Sheets and dialogs](#sheets-and-dialogs) |

Amounts are shown and counted in twelfths of a unit (so ¼, ⅓, ½ are exact): `pantry/quantity.js` (`formatQuantity`, `TWELFTHS_PER_UNIT`, `MAX_TWELFTHS`), units in `i18n/en/units.json`.

## Groceries

Route `/groceries`, page `pages/GroceriesPage.vue`. Data: `GET /api/grocery-list` and `GET /api/items`. One page, two steps: while there is no open list it shows the prepare step, once a trip is started it shows the shop step. The page is a child of the Pantry tab.

| On screen | File and anchor | Logic |
| --- | --- | --- |
| Title **Groceries**, subtitle **Started by {name}** (shop step only) | `pages/GroceriesPage.vue` `t:groceries.shop.startedBy`, `t:nav.groceries` | `subtitle` |
| **Close** button, back to `/pantry` | `pages/GroceriesPage.vue` `data-test="close-groceries"`, `t:groceries.close` | |

### Prepare step

`components/groceries/GroceryPrepare.vue`, shown while no list is open.

| On screen | File and anchor | Logic |
| --- | --- | --- |
| Hint **What is running low is ticked...** | `components/groceries/GroceryPrepare.vue` `t:groceries.prepare.hint` | |
| Section **To buy** with a count of ticked rows | `components/groceries/GroceryPrepare.vue` `t:groceries.prepare.section` | `rows`, `chosen`, `skipped` |
| A row with checkbox, name, detail (**{amount} left**) or the badge **Out** | `components/groceries/TickRow.vue` `data-test="tick-row"` | `detailOf`; tick calls `choose` |
| Empty state **Nothing is running low** | `components/groceries/GroceryPrepare.vue` `t:groceries.prepare.empty.title` | |
| Button **Add an item** (opens the search, can create a new item) | `components/groceries/GroceryPrepare.vue` `t:groceries.prepare.add` | `ItemPicker`, `add` |
| Button **Start shopping** (disabled while nothing is ticked) | `components/groceries/GroceryPrepare.vue` `data-test="start-shopping"`, `t:groceries.prepare.start` | `start`: `POST /api/grocery-list`, toast **Shopping trip started** |

### Shop step

`components/groceries/GroceryShop.vue`, shown while a list is open.

| On screen | File and anchor | Logic |
| --- | --- | --- |
| **{done} of {total} ticked** | `components/groceries/GroceryShop.vue` `data-test="progress"`, `t:groceries.shop.progress` | |
| Button **Add** (item search, can create) | `components/groceries/GroceryShop.vue` `t:groceries.shop.add` | `add`: `POST /api/grocery-list/items` |
| Sections by place with big tick rows; ticked rows are crossed out; ticks are applied at once | `components/groceries/GroceryShop.vue`, `components/groceries/TickRow.vue` | `ticks.tick` in `composables/useGroceryTicks.js` (`PUT /api/grocery-list/items/{id}/ticked`) |
| Empty state **The list is empty** | `components/groceries/GroceryShop.vue` `t:groceries.shop.empty.title` | |
| Button **Back home**, to `/groceries/put-away` | `components/groceries/GroceryShop.vue` `data-test="back-home"`, `t:groceries.shop.backHome` | |

Both steps reuse `components/pantry/ItemPicker.vue`, `components/ui/PageSection.vue`, `components/ui/EmptyState.vue`.

### Put away

Route `/groceries/put-away`, page `pages/PutAwayPage.vue`. Data: `GET /api/grocery-list` (leaves for `/groceries` if there is no open list).

| On screen | File and anchor | Logic |
| --- | --- | --- |
| Title **Put away**, button **Back to the list** | `pages/PutAwayPage.vue` `t:groceries.putAway.title`, `t:groceries.putAway.back` | |
| Hint **Check what you bought and put it away...** | `pages/PutAwayPage.vue` `t:groceries.putAway.hint` | |
| Sections by place; each bought item with a stepper (shows the new total, a preview like **¼ → 1¼**, or **Nothing added**) and fraction chips | `components/groceries/BoughtRow.vue` `data-test="bought-line"` | `setAmount`; steps from `groceries/lists.js` (`boughtStep`, `boughtMax`, `boughtOf`) |
| Empty state **Nothing ticked** | `pages/PutAwayPage.vue` `t:groceries.putAway.nothing.title` | |
| Fold **Not bought ({count})** / **Hide what was not bought**; the rows inside are tick rows, ticking one moves it up | `pages/PutAwayPage.vue` `data-test="toggle-unbought"`, `t:groceries.putAway.notBoughtShow` | `unbought`, `include` |
| Button **Add anything** (item search) | `pages/PutAwayPage.vue` `t:groceries.putAway.add` | `ItemPicker` |
| Button **Done**: adds the amounts to the stock, closes the list, toast **Groceries put away** | `pages/PutAwayPage.vue` `data-test="put-away-done"`, `t:groceries.putAway.done` | `done`: `POST /api/grocery-list/put-away` |

## Recipes

### List

Route `/recipes`, page `pages/RecipesPage.vue`. Data: `GET /api/recipes`.

| On screen | File and anchor | Logic |
| --- | --- | --- |
| Title **Recipes** and the button **New recipe** (to `/recipes/new`) | `pages/RecipesPage.vue` `t:recipes.new` | |
| Empty state **No recipes yet** | `pages/RecipesPage.vue` `t:recipes.empty.title` | |
| One card per recipe, with chips, no action button; the name opens the recipe | `components/cooking/RecipeCard.vue` | |

### One recipe

Route `/recipes/:id`, page `pages/RecipePage.vue`. Data: `GET /api/recipes` (the page picks its recipe from the list).

| On screen | File and anchor | Logic |
| --- | --- | --- |
| Link **All recipes**, top left | `pages/RecipePage.vue` `recipe__back`, `t:recipes.page.back` | |
| Title with the recipe name; for a prep the subtitle **Makes {amount} {name}** | `pages/RecipePage.vue` `t:recipes.page.makes` | `describeQuantity` from `pantry/quantity.js` |
| Button **Edit** (to `/recipes/:id/edit`) | `pages/RecipePage.vue` `t:recipes.page.edit` | |
| Badge **Prep** | `pages/RecipePage.vue` `recipe__badge`, `t:recipes.badge.prep` | |
| Section **Ingredients** with a count; each line: icon, name, **have / need** amounts | `pages/RecipePage.vue` `data-test="recipe-line"`, `data-test="have"`, `data-test="need"` | `mark`, `have`, `need`, `lacks`, `waiting` |
| Line tags **Optional**, **Tracked by hand**, **Using {name}** (a variant stands in) | `pages/RecipePage.vue` `data-test="optional"`, `data-test="variant"`, `t:recipes.page.byHand` | |
| Note **Make {names} first, then everything is there.** with button **Make {name}** | `pages/RecipePage.vue` `data-test="prep-first-note"`, `data-test="make-first"`, `t:cook.makeFirst` | `prepFirst`; `make` opens `PrepSheet` |
| Note **Short on {names}...** | `pages/RecipePage.vue` `data-test="short-note"`, `t:recipes.page.short` | |
| Button **Cook it** (meals): opens the meal sheet filled from the recipe | `pages/RecipePage.vue` `data-test="cook-it"`, `t:recipes.page.cookIt` | `MealSheet`, `linesFromRecipe` |
| Button **Make it** (preps): opens the prep sheet | `pages/RecipePage.vue` `data-test="make-it"`, `t:recipes.page.makeIt` | `PrepSheet` |
| Empty state **This recipe is gone** (deleted elsewhere) | `pages/RecipePage.vue` `t:recipes.page.notFound.title` | |

### Editor

Routes `/recipes/new` and `/recipes/:id/edit`, page `pages/RecipeEditPage.vue` (the same file for both; `editingId` is null when new).

| On screen | File and anchor | Logic |
| --- | --- | --- |
| Back link: **All recipes** (new) or the recipe name (edit) | `pages/RecipeEditPage.vue` `edit__back` | |
| Title **New recipe** / **Edit recipe** | `pages/RecipeEditPage.vue` `t:recipes.edit.titleNew`, `t:recipes.edit.titleEdit` | |
| Field **Name** | `pages/RecipeEditPage.vue` `t:recipes.edit.name` | `form.name` |
| Switch **It makes**: **A meal** / **A prep** | `pages/RecipeEditPage.vue` `t:recipes.edit.kind.label` | `form.kind`, `kindOptions` |
| Section **Ingredients**; text **Add the ingredients the recipe needs.** when empty | `pages/RecipeEditPage.vue` `t:recipes.edit.lines`, `t:recipes.edit.noLines` | `form.lines`, line shape in `cooking/recipe.js` |
| One ingredient: name, trash button, switch **Amount** / **Some**, stepper plus fraction chips, switch **Optional** | `components/cooking/RecipeLineEditor.vue` `data-test="recipe-line"`, `data-test="line-optional"`, `t:recipes.edit.optional` | `mode`, `whole`, `fraction`, `optional` |
| Item search under the lines (ingredients only, can create a new ingredient) | `pages/RecipeEditPage.vue` | `ItemPicker` with `ingredients-only`, `addLine` |
| Section **The ingredient it makes** (preps only): chosen output with a change button, or a picker **Pick the ingredient it makes** | `pages/RecipeEditPage.vue` `data-test="prep-output"`, `t:recipes.edit.output` | `chooseOutput`, `form.output` |
| **Yield** stepper and fraction chips (preps only) | `pages/RecipeEditPage.vue` `t:recipes.edit.yield` | `form.whole`, `form.fraction` |
| Red error text under the form | `pages/RecipeEditPage.vue` | `problem`; `components/ui/FieldError.vue` |
| Button **Delete** with a confirm dialog **Delete {name}?** (edit only) | `pages/RecipeEditPage.vue` `t:recipes.edit.delete` | `remove`: `DELETE /api/recipes/{id}`, toast **Recipe deleted**, back to `/recipes` |
| Button **Save recipe** (disabled until complete) | `pages/RecipeEditPage.vue` `data-test="save-recipe"`, `t:recipes.edit.save` | `save`: `POST /api/recipes` or `PUT /api/recipes/{id}`, then to the recipe page |

## History

Route `/history`, page `pages/HistoryPage.vue`. Data: `GET /api/meals` (pages of meals, newest day first).

| On screen | File and anchor | Logic |
| --- | --- | --- |
| Title **History** | `pages/HistoryPage.vue` `t:nav.history` | |
| Empty state **No meals yet** | `pages/HistoryPage.vue` `t:history.empty.title` | |
| Day sections titled **Today**, **Yesterday** or a date, with a count | `pages/HistoryPage.vue` `t:history.today`, `t:history.yesterday` | `dayLabel`, `days`; dates in `dates/days.js` |
| A meal card: type (**Breakfast**, **Lunch**, **Dinner**, **Snack** with an icon), name | `pages/HistoryPage.vue` `data-test="meal"`, `t:meals.type.dinner` | `MEAL_ICONS` in `cooking/mealIcons.js`, `nameOf` |
| People who ate (small chips) | `pages/HistoryPage.vue` `data-test="eater"`, `t:history.eaters` | |
| Fold **Ingredients ({count})** / **Hide ingredients**, then each line with its amount | `pages/HistoryPage.vue` `data-test="toggle-lines"`, `data-test="meal-line"`, `t:history.lines.show` | `expanded`, `toggle`, `quantityOf` |
| Trash button on a meal | `pages/HistoryPage.vue` `t:history.delete.label` | `askToDelete` opens the dialog |
| Dialog **Delete this meal?** with switch **Put ingredients back** (only when the meal had lines), **Cancel**, **Delete** | `components/cooking/DeleteMealDialog.vue` `data-test="confirm-delete-meal"`, `t:history.delete.title` | page `remove`: `DELETE /api/meals/{id}?giveBack=1` or `0`, toast **Meal deleted** |
| Button **Load older meals** (only when more exist) | `pages/HistoryPage.vue` `data-test="load-older"`, `t:history.loadOlder` | `loadOlder`: `GET /api/meals?before=` |

## Settings, Credits, not found

| On screen | File and anchor | Logic |
| --- | --- | --- |
| `/settings`: title **Settings**, switch **Language** (English, Français) | `pages/SettingsPage.vue` `t:settings.language` | `chooseLanguage` in `i18n/locale.js` writes the `locale` cookie and reloads |
| `/credits`: title **Credits**, a list of fonts, icons and libraries with author and licence, each a link | `pages/CreditsPage.vue` `t:credits.title` | `CREDITS` array in the same file; the licence list is also in `docs/assets.md` |
| Any unknown address: **This page wandered off** and a **Back to the kitchen** button (full reload to `/`) | `pages/NotFoundPage.vue` `t:notFound.title` | the `not-found` route in `assets/router.js` |

Settings and Credits have no tab; they open from the account menu.

## Sign-in and server pages

- Sign-in is on duprat.cloud accounts, there is no password form here. `/login` sends you to accounts; `/login/check` brings you back: `src/Presentation/Web/Security/LoginController.php`, `LoginCheckController.php`.
- Sign-in error page (shown for a failed sign-in or too many tries): `pages/auth/LoginPage.vue`, inside `layouts/AuthLayout.vue` (wordmark, card, title **Sign in**). It shows the red message from the server (`components/auth/AuthMessage.vue`), the text **muhmeal uses your duprat.cloud account...** and the button **Sign in with duprat.cloud** (`t:auth.login.retry`) back to `/login`. Text keys `t:auth.login.title`, `t:auth.login.intro`.
- It is mounted by `assets/auth.js` into `templates/auth.html.twig`, rendered by `src/Presentation/Web/AuthPage.php` (second Vite entry `auth`; the app is the entry `app`).
- Twig: `templates/base.html.twig` (page head, `theme-color`, no-index), `templates/app.html.twig` (the SPA host: page session JSON `#app-session`, preloaded data `#app-preload`, `#app`).
- No emails, PDFs or other server pages.

## Sheets and dialogs

Sheets slide up from the bottom (`components/ui/BottomSheet.vue`); dialogs are centred.

| On screen | File and anchor | Logic |
| --- | --- | --- |
| Meal sheet, title **Log a meal** (empty) or **Cook {name}** (from a recipe): **Which meal** (Breakfast, Lunch, Dinner, Snack), **Which day** (Today, Yesterday, Another day with a date picker), **Who ate** (the kitchen members, several allowed), **Title** (**Optional when you list ingredients.**), **Ingredients used** | `components/cooking/MealSheet.vue` `t:meals.sheet.title`, `t:meals.type.label`, `t:meals.day.label`, `t:meals.eaters.label`, `t:meals.title.label`, `t:meals.lines.label` | `submit`: `POST /api/meals` |
| Meal sheet footer: **Log meal** (or **Cook it** when opened from a recipe), disabled until valid | `components/cooking/MealSheet.vue` `data-test="submit-meal"`, `t:meals.sheet.submit` | `canSubmit` |
| After saving: the pot and the used ingredients ticking down, **Enjoy your meal!**, button **Done** | `components/cooking/CookSuccess.vue` `data-test="cook-success"`, `data-test="stock-tick"`, `t:meals.done.title`, `t:meals.done.close` | `done` in `MealSheet.vue`; toast **Meal logged** |
| Ingredients used list: a line per ingredient with trash, stepper and a preview of the stock after; **Not deducted** when the amount is 0; an item search to add more | `components/cooking/UsedLines.vue` `data-test="used-line"`, `data-test="used-preview"`, `data-test="used-note"`, `t:meals.lines.notDeducted` | `withIngredient`, `setAmount`, `ItemPicker` |
| Prep sheet **Make {name}**: **Makes** (the output name), **Amount made** stepper with a preview, **Ingredients used**, button **Make it**, then the success view with **All done!** | `components/cooking/PrepSheet.vue` `data-test="prep-preview"`, `t:meals.prep.title`, `t:meals.prep.submit` | `submit`: `POST /api/recipes/{id}/make`; toast **{name} made** |
| Item sheet **New item**, **New ingredient** or **Edit item**: **Name**, **What it is** (Ingredient or Household item, hidden when ingredients only), **Where it lives** (not for household), **Counted in** (unit select), **How much do you have?** with fraction chips (new only), **Track by hand**, **Stock alert** with **Running low at** stepper, **Buy in** (months, **All year**, **Never**), **Variant of** | `components/pantry/ItemSheet.vue` `data-test="kind"`, `data-test="alert"`, `data-test="months"`, `data-test="never"`, `data-test="variant-of"`, `t:pantry.sheet.name`, `t:pantry.sheet.location`, `t:pantry.sheet.unit`, `t:pantry.sheet.manual`, `t:pantry.sheet.alert`, `t:pantry.sheet.months`, `t:pantry.sheet.variantOf` | `save`: `POST /api/items` or `PUT /api/items/{id}`; units from `i18n/en/units.json` |
| Item sheet footer: **Delete** (edit only, confirm dialog **Delete {name}?**), **Save & add another** (new only, not in pickers), **Save** | `components/pantry/ItemSheet.vue` `t:pantry.sheet.delete`, `t:pantry.sheet.saveAndAdd`, `t:pantry.sheet.save` | `remove`: `DELETE /api/items/{id}`; after save the toast **{name} added** |
| Stock sheet **How much {name}?**: summary line, **Whole units** stepper, **And a bit more** chips, button **Set stock** | `components/pantry/StockSheet.vue` `data-test="stock-summary"`, `t:pantry.stock.title`, `t:pantry.stock.save` | `save`: `PUT /api/items/{id}/stock` (the only absolute write) |
| Item picker (**Add item**, **Add ingredient**): search box, rows with place icon, name and **{amount} left**, **No item matches**, **Add “{name}”** to create (opens the item sheet) | `components/pantry/ItemPicker.vue` `data-test="picker-open"`, `data-test="picker-option"`, `data-test="picker-create"`, `t:pantry.picker.items.add`, `t:pantry.picker.create` | `expand`, `pick`, `create`; items from `GET /api/items`; `words` is `items` or `ingredients` |
| Confirm dialogs for deleting an item or a recipe | `components/ui/ConfirmButton.vue` `t:ui.confirm.message`, `t:ui.confirm.action` | props `title`, `message`; emits `confirm` |

## Shared building blocks

| Piece | File |
| --- | --- |
| Button (also renders as link when given `to` or `href`; variants `secondary`, `ghost`, `danger`; `loading`) | `components/ui/BaseButton.vue` |
| Round icon button with tooltip | `components/ui/IconButton.vue` |
| Page title row with optional subtitle and action buttons | `components/ui/PageHeader.vue` |
| Section with a title and a count | `components/ui/PageSection.vue` |
| Empty state (icon, title, hint, optional button) | `components/ui/EmptyState.vue` |
| Label and hint around a field; error under it | `components/ui/FormField.vue`, `components/ui/FieldError.vue` |
| Chip group, single or `multiple` (switches, place filter, meal type) | `components/ui/ChipGroup.vue` |
| Select (unit, variant) | `components/ui/BaseSelect.vue` |
| On/off switch | `components/ui/BaseSwitch.vue` |
| Date field with calendar (**Open the calendar**, **Clear the date**, **Previous month**, **Next month**) | `components/ui/BaseDatePicker.vue`, `t:ui.date.open` |
| Centred modal with a close button (not used by any page now) | `components/ui/BaseModal.vue` |
| Bottom sheet | `components/ui/BottomSheet.vue` |
| Delete confirm (button plus alert dialog) | `components/ui/ConfirmButton.vue` |
| Toast list | `components/ui/ToastHost.vue` |
| Quantity stepper with plus and minus | `components/pantry/QuantityStepper.vue` |
| Fraction chips (none, ¼, ⅓, ½...) | `components/pantry/FractionChips.vue` |
| Tick row (Reka checkbox) | `components/groceries/TickRow.vue` |
| Auth error or status line | `components/auth/AuthMessage.vue` |
| Place icons and the list of places | `pantry/locations.js` |
| Amount maths and display (twelfths) | `pantry/quantity.js` |
| Item name search | `pantry/search.js` |
| Meal type rules and icons | `cooking/mealType.js`, `cooking/mealIcons.js` |
| Recipe helpers and ingredient lines | `cooking/recipe.js`, `cooking/lines.js` |
| Grocery list maths | `groceries/lists.js` |
| Day labels and dates | `dates/days.js`, `composables/useDates.js` |
| Translations: `i18n/en/*.json`, `i18n/fr/*.json` (same keys, checked by `i18n/messages.test.js`), loader `i18n/index.js` | `i18n/` |

Styles are scoped in each `.vue`; colours, spacing and fonts are tokens in `assets/styles/tokens.css`.

## Outside the window

- Android app: a WebView shell around the production site, `android/app/src/main/kotlin/cloud/duprat/muhmeal/MainActivity.kt`. It reloads every 5 seconds after a network or 5xx error, flushes cookies on pause, goes back with the system Back button, and opens links to other hosts in the browser. Which hosts stay in the app (the app and accounts.duprat.cloud) and when the screen shows over the lock screen (only on `/groceries` pages, so the list can be read in a shop) is `android/app/src/main/kotlin/cloud/duprat/muhmeal/Hosts.kt`. App name: `android/app/src/main/res/values/strings.xml` (and `values-fr`).
- Sync between two phones: `composables/useSync.js` refetches all data when the window gets focus, comes back online, or every minute while visible.
- No notifications, no widget, no service worker. No keyboard shortcuts.
- Console: `bin/console` (Symfony), `make fixtures` loads the demo accounts `demo` and `sam`.

## From a button to the backend

1. The page or component calls a composable: `useApi()` in `composables/useApi.js`: `load(url, ref)` for reads (cached, refetched in the background), `post`, `put`, `del` for writes. Writes are usually wrapped in `useToast().attempt(...)`.
2. The URL is `/api/<area>/...`: areas are `items` (Pantry), `recipes` and `meals` (Cook, Recipes, History), `grocery-list` (Groceries).
3. The route is a single-action controller in `src/Presentation/Api/<Context>/<Verb><Thing>Controller.php` (contexts `Stock`, `Cooking`, `Groceries`). Page data for first paint is preloaded by `src/Presentation/Web/AppShellController.php` (`pageUrls()`).
4. The controller calls one handler: `src/Application/<Context>/<UseCase>/Handler.php`, with a `Command`.
5. The handler works on entities in `src/Domain/<Context>/` (the "can I cook it" rule is `Domain\Cooking\Planner`) and ends with `Transaction::commit()`. Rules are written in `docs/business/`.

Guessing the file: Pantry actions are in `Stock` (`AddItemController`, `EditItemController`, `SetStockController`, `AdjustStockController`, `RemoveItemController`, `ListItemsController`); recipe and meal actions in `Cooking` (`WriteRecipeController`, `EditRecipeController`, `RemoveRecipeController`, `MakePrepController`, `LogMealController`, `RemoveMealController`, `ListMealsController`, `ListRecipesController`); grocery actions in `Groceries` (`StartGroceryListController`, `ShowGroceryListController`, `AddGroceryItemController`, `TickGroceryItemController`, `PutAwayGroceriesController`). The page for a route is named after it in `pages/` (`/pantry` is `PantryPage.vue`).
