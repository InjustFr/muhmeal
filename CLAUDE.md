# muhmeal — project guide for Claude

Shared kitchen manager. Two people share one kitchen: they track what is in the fridge, freezer and pantry, see which recipes can be cooked right now, cook them so the stock goes down, log meals that have no recipe, keep a meal history and run a grocery cycle (prepare, shop, put away).
UI languages: **English and French**. URLs, code, commits: **English**.

**Business rules live in [`docs/business/`](docs/business/README.md)** — read the relevant page before touching a domain concept, and update it in the same commit when a rule changes.

Architecture and conventions were taken from MossyDew (`~/Sites/mossyleaf-studio/mossydew`, its `CLAUDE.md` helps when in doubt); muhmeal is no longer part of mossyleaf, and the deliberate differences are listed at the end of this file.

## Verification

The `verify-muhmeal` skill ([SKILL.md](.claude/skills/verify-muhmeal/SKILL.md)) drives the app the way a user does and captures proof.

- **Use**: before saying a change works, drive the feature it touches with the matching file in `.claude/skills/verify-muhmeal/features/` (journeys in `steps/`).
- **Update**: `features/` lists every feature and every way to reach it. A change that adds, removes, renames or moves anything the user sees or clicks updates it in the same commit.

## Code style

- **Never write comments** — no docblocks, no inline `//`/`#`, no `<!-- -->`, no `{# #}`. Only type-only PHPDoc the type system needs (`@return list<Item>`) is allowed.
- **SOLID in every layer**: one use case per handler, one route per controller, one exception per file; extend by adding a class (a controller, an exception subclass), not by growing `switch`/`instanceof` branches; Domain and Application own their ports.
- **Never commit the production app host**: the repository is public. Docs and examples say `<app host>` or `https://muhmeal.example.com`; the real one only lives in the server `.env`, the proxy configuration, the accounts server and the git-ignored `android/local.properties`. The `duprat.cloud` brand and its sign-in host `accounts.duprat.cloud` are public (users see them) and may be committed. Before committing, `git grep` for the app host (`muhmeal.` followed by the domain of `DEPLOY_HOST`, top of the `Makefile`): nothing may match.

Generic Symfony conventions: see `AGENTS.md` (this file wins when they disagree).

## Stack

- Symfony 8.1, PHP 8.5 (FrankenPHP), Doctrine ORM 3, PostgreSQL 18, ULIDs.
- Vue 3 SPA (vue-router) mounted in one Twig shell, bundled by **Vite** through `pentatrion/vite-bundle` (`vite_entry_script_tags('app')`). The sign-in error page is a second entry (`auth`).
- Tests: PHPUnit 13 (unit + functional, DAMA rollback), Vitest (pure JS modules), Playwright (e2e).

## Running things (always in Docker)

```bash
make up              # php + database + node (Vite dev server, 127.0.0.1:5176 only) + mock accounts (:8096) → http://localhost:8095
make db              # create + migrate dev DB
make fixtures        # demo accounts `demo` and `sam` (fixtures/Story)
make migration       # doctrine:migrations:diff after mapping changes
make test            # PHPUnit; make test-unit / test-functional
make test-js         # Vitest
make deptrac / make cs / make cs-fix / make phpstan   # keep all at 0
make audit           # composer audit + npm audit (high and above, production dependencies)
make e2e             # Playwright (desktop + Pixel 7) against php-e2e (APP_ENV=test)
make qa              # everything above, the gate before a commit
```

Shared make targets (`common.mk`, `android.mk`), CI and the deptrac/PHPUnit configs are synced from `~/Sites/mossyleaf-studio/toolchain`: change them there and run its `./sync`, never edit the copies here.

## Backend architecture (Onion) — `src/`

| Layer | Contains | May depend on |
|---|---|---|
| `Domain/` | Entities (rich, **no setters**), value objects, domain services, repository **interfaces**, exceptions | nothing |
| `Application/` | Use cases `<Context>/<UseCase>/{Command, Handler}`, views, read ports (`KitchenMembers`), ports (`CurrentUser`, `Transaction`) | Domain |
| `Infrastructure/` | Doctrine repositories and read ports, security adapters (duprat.cloud accounts OIDC client) | Domain, Application |
| `Presentation/` | `Api/` JSON controllers + payload DTOs, `Web/` Twig shells, auth pages and security listeners | Application, Domain |

Contexts: `Identity`, `Stock` (the `Item`s the kitchen keeps, each of a `Kind`: `ingredient` or `household`, independent of its `Location` fridge / freezer / pantry / home; only ingredients enter a recipe, meal or prep and have hand tracking, buying months and variants; API `/api/items`) and `Cooking` (recipes, meals and the history, which keep the word "ingredient" for the role an item plays in them: `RecipeLine::ingredient()`, `ingredientId`; `Domain\Cooking\Planner` decides what is makeable, following variants and preps, and `Application\Cooking\RecipeViews` feeds it every prep; `Application\Stock\RemoveItem` and `EditItem` ask the Cooking `RecipeRepository` before deleting an item or making it a household item) exist, and so does `Groceries` (the one open `GroceryList` and its `GroceryItem`s, each holding an `item()` and sent as `itemId`, deleted when put away; the `Suggestion` rule says an item is suggested when it is running low and not homemade, i.e. not the output of a prep, and `Application\Stock\ItemViews` puts it on `ItemView` as `suggested` and `homemade`). `Shared` holds `Day`, `OptionalText` and the exception bases.

- Doctrine mapping = attributes on Domain entities. Dates without time are `date_immutable` built through `Domain\Shared\Day` — never `new \DateTimeImmutable()` for a day. **The client sends the day it means** (its local date), so the server has no time zone.
- Invariants throw `DomainException` subclasses (`<Context>/Exception/<Violation>.php`) → 422 `problem+json` (404 for `NotFound`) through `DomainExceptionListener`, message translated from `translations/exceptions+intl-icu.<locale>.yaml`.
- Handlers are invokable, end with `Transaction::commit()`. No bus, no domain events.
- **One shared kitchen, no owner scoping**: every signed-in user sees and edits everything, so there is no `OwnerScope`. Writes that two phones may send at once are relative (`adjust by +1`, "cook this", "put away"), never a stale absolute value; only an explicit "set exact amount" sends an absolute one.
- The page session (`#app-session`: `userId`, `displayName`, `email`, `members: [{id, name}]`, `logoutToken`, `accountsUrl`) is rendered by `templates/app.html.twig`; there is no endpoint for the current user or the members.

## Accounts & security

- **Sign-in = duprat.cloud accounts** (the `personal` brand of the shared Authentik, at `accounts.duprat.cloud`, project `~/Sites/mossyleaf-studio/accounts`): no password, sign-up or invitation here. Accounts are invited in Authentik and need its `muhmeal` group. `/login` redirects there (OIDC code flow + PKCE, `OidcSingleSignOn` of the bundle below), `/login/check` (`AccountsAuthenticator`) exchanges the code, reads userinfo and runs `SignInHandler`: user found by `accountId` (OIDC `sub`), else a new user is created. Config: `ACCOUNTS_URL`, `OIDC_*` env vars.
- Dev and e2e use a mock OIDC server (`oidc` service, http://localhost:8096): type `demo` or `sam` (fixture accounts) or any name plus claims `{"email": "…", "name": "…"}` for a new account. PHPUnit uses `Tests\Support\FakeAccounts` (`https://accounts.test`).
- The code shared with the other mossyleaf apps is the Composer package `mossyleaf-studio/sign-in-bundle` (namespace `Mossyleaf\SignIn`, repository https://github.com/mossyleaf-studio/sign-in-bundle, whose README says what an app must provide): change it there, release a version, then run `docker compose exec php composer update mossyleaf-studio/sign-in-bundle` here. `AccountsAuthenticator`, `UserProvider`, `SignInHandler`, `LoginController` and `AuthenticationEntryPoint` stay in `src`.
- Session firewall with the `AccountsAuthenticator`, sessions in PostgreSQL (`PdoSessionHandler`), remember-me always on (so phones stay signed in), CSRF logout that also ends the accounts session. The JSON API uses the session cookie; `SameOriginGuard` rejects cross-site writes.
- **Security headers** (`Presentation\Web\SecurityHeaders`, main requests only): a strict CSP (`default-src 'self'`, no inline script or style, no external host, `form-action` allows the accounts origin), HSTS over HTTPS, `nosniff`, `Referrer-Policy: same-origin`, `Permissions-Policy`, COOP/CORP `same-origin`, `X-Frame-Options: DENY`, `X-Robots-Tag: noindex, nofollow, noarchive`. The CSP is not sent in `dev` (Vite injects inline code). So the front end has **no inline `<script>` other than `type="application/json"` data blocks, no `style="…"` in markup or Twig, no `eval`/`new Function`, no external host**: Vue `:style` bindings (CSSOM) are fine, and Vite must not inline assets as `data:` fonts.
- **Not discoverable**: `public/robots.txt` disallows everything, `<meta name="robots" content="noindex, nofollow">` in `templates/base.html.twig`.
- **Rate limit**: `LoginRateLimit` limits `/login` and `/login/check` per address (`LOGIN_RATE_LIMIT`, 30 per 15 minutes) and answers 429. The e2e stack raises it.
- **Supply chain**: `make audit` runs `composer audit` and `npm audit --omit=dev --audit-level=high` in `make qa` and CI; `.github/dependabot.yml` bumps composer, npm (root and `e2e`), Docker and Gradle weekly (GitHub Action versions are bumped in `~/Sites/mossyleaf-studio/toolchain`, which syncs `common.mk`, `android.mk` and CI to every app).
- **Exception tracking**: `sentry/sentry-symfony` (loaded in `prod` and `test` only) sends unhandled exceptions, failed commands and Monolog `error`+ records (`LogToSentryIssueHandler`, `ExceptionToSentryIssueHandler`) to the self-hosted GlitchTip when `SENTRY_DSN` is set (empty = nothing sent; dev, e2e and CI never set it); release = `SENTRY_RELEASE` (the image `TAG`, set by `deploy/compose.yaml`). `Infrastructure\Monitoring\ErrorEventFilter` (`before_send`) drops `DomainException`, 4xx HTTP exceptions, access and sign-in refusals and unique violations, and removes the user, headers, cookies, body, query string, Monolog context and extra, and the command line; `ExceptionMessageScrubber` replaces every message of a database, PDO or HTTP client failure (or one caused by it) with its class and drops its log text. `data_collection` in `sentry.yaml` leaves on what it does not list: list any new kind of data there. Sending blocks the request, hence the 1 s connect and 2 s total timeouts. Tests record events in `Tests\Support\FakeErrorTransport`.

## Frontend — `assets/`

- `app.js` mounts the SPA in `templates/app.html.twig` (`#app-session`, `#app-preload` filled by `AppShellController` through `ApiPreload`). A new page that loads data on mount adds its URL to `AppShellController::pageUrls()`, and shared data to `ALWAYS`.
- `vue/layouts/AppShell.vue` keeps the header (lowercase `muhmeal` wordmark in Fredoka, avatar menu) and the navigation mounted across routes: four tabs — **Cook** `/`, **Pantry** `/pantry` (which also owns `/groceries`, opened from its "Go shopping" button and closed back to it), **Recipes** `/recipes`, **History** `/history` — as a bottom tab bar, a left rail from 48rem. Each tab reopens the last page visited under it, and pages stay alive in a `KeepAlive` keyed by `fullPath` (max 10) so a draft survives a tab switch: a page reads its route params once at setup, resets its own form after a save, and a watcher that redirects checks `route.name` first since it also runs while the page is hidden. Pages are thin orchestrators.
- Cooking UI: Cook `/` (makeable recipes, "Log a meal"), Recipes `/recipes`, `/recipes/new`, `/recipes/:id`, `/recipes/:id/edit`, History `/history`. `MealSheet` (cook a recipe or log a free meal) and `PrepSheet` share `UsedLines` and the reusable `ItemPicker` (search + inline create through `ItemSheet`; `ingredients-only` hides household items and creates ingredients, Groceries reuses it without); the pure logic lives in `assets/vue/cooking/` (`mealType.js`, `lines.js`, `recipe.js`, tested with Vitest). Pages that load recipes or meals are listed in `AppShellController::pageUrls()`.
- Groceries UI: `/groceries` is the prepare step (`GroceryPrepare`, suggested items pre-ticked) while there is no open list and the shop step (`GroceryShop`, big `TickRow`s on Reka Checkbox, ticks applied optimistically by `useGroceryTicks`) while there is one; `/groceries/put-away` (`PutAwayPage`, `BoughtRow` steppers with a `¼ → 1¼` preview, a collapsed "Not bought" section, "Add anything") ends the cycle. The pure grouping and ordering lives in `assets/vue/groceries/lists.js` (Vitest). Rules: `docs/business/groceries.md`.
- Data goes through `composables/useApi.js` (`load` = stale-while-revalidate, writes send `X-Refresh`; sync across devices = refetch on focus and every minute while visible, `useSync`).
- **Keyboard focus is never lost**: `composables/useKeptFocus.js` (called once in `AppShell`) gives it to the control that replaces a removed one, to the opener of a closed sheet, or to `main` on a new page. A button that saves or has reached its limit stays focusable: `aria-disabled` and `ignoreWhenUnavailable`, as in `BaseButton` and `QuantityStepper`, never `disabled`.
- Interactive widgets on **Reka UI**; icons **Phosphor** (`@phosphor-icons/vue`, `size` in rem): `duotone` for navigation and decoration, `bold` for actions, no emoji; no native select/checkbox/date inputs.
- CSS: BEM, `<style scoped>`, tokens in `assets/styles/tokens.css`, **rem only** (except inside SVG drawings). "Cozy farmhouse kitchen" look: a fixed palette (warm cream background, warm-white surfaces, warm brown ink, moss accent `#5b7f3a`, sunflower highlight, terracotta for danger and "out", mint / ice blue / wheat location tints `--location-*`) — never hardcode a colour outside `tokens.css`. Round shapes (`--radius` 1rem, `--radius-lg` 1.5rem on cards and sheets, pill chips), chunky buttons with a `--lip` that presses down on `:active`, touch targets of at least `--target` (2.75rem), soft warm shadows. Fonts: Fredoka (display) and Nunito (text), self-hosted via `@fontsource-variable`. No dark mode, no theme picker.
- **Never hardcode a user-visible string**: vue-i18n keys from `assets/vue/i18n/<locale>/<namespace>.json` (same keys in every locale; `messages.test.js` checks it). The language comes from the `locale` cookie, then the browser.
- Motion: one bold moment, the "Cook it" success (the pot bounces, the used stocks tick down, a CSS steam puff rises); `prefers-reduced-motion` disables it.
- Assets: Phosphor glyphs only, no images, no AI-generated art; every third-party asset is listed with its licence in `docs/assets.md` and on `/credits`.

## Android app — `android/`

A WebView shell of the production site: Kotlin, no Compose, no widget, `cloud.duprat.muhmeal`, the only logic worth a test is `Hosts` (in-app vs browser). Built on the Mac, not in Docker: `make android-sdk` once, then `make apk`, `make apk-install`, `make android-test` (needs JDK 17 to 26 on the PATH). The app URL comes from the git-ignored `android/local.properties` (`appUrl`) and the build fails without it; `android/keystore.*` is never committed (updates need the same key; `make apk` creates it once, in the main checkout only). Setup and limits: `docs/apps.md`, rules: `docs/business/apps.md`.

## Testing expectations

- Every `src` method keeps a CRAP score ≤ 10, checked by `make crap` (PHPUnit with pcov coverage, then `bin/crap` on the Crap4J report; part of `make qa` and the CI checks job): a method above complexity 10 is split, a lower one gets tests. Wall-clock budgets carry `#[Group('timing')]` and run outside coverage.
- PHPStan level 10 on `src`, `tests`, `fixtures`, with the dead methods of `src` (a call from a test does not count); ignores only in `phpstan.dist.neon`.
- Unit test every business rule; functional test every handler (KernelTestCase, real DB) and endpoint (WebTestCase); Playwright for user journeys.
- Every Playwright spec imports `test` and `expect` from `e2e/tests/support/test.js`, whose `page` fixture fails the test on any `securitypolicyviolation` and whose `context` fails it when the keyboard focus is lost to the page. A new page or sheet joins `layout.spec.js` with its long names. Sign in with `support/session.js` (`demo` or `sam`).

## Differences from MossyDew

- One shared kitchen instead of owner scoping; no `OwnerScope` and no `AtomicChange` (two requests on the same stock within milliseconds can still lose one change, accepted for two people).
- No time zone, theme or device-token settings (language is a per-device cookie set on `/settings`), no widget, no iOS, no PWA or service worker.
- Security headers, the sign-in rate limit, `robots.txt` and dependency audits are new here.
- Phosphor icons, Fredoka and Nunito and a fixed palette instead of Lucide, Patua One and Inter and user themes.

## Git

One commit per feature, conventional messages. No co-author lines.
