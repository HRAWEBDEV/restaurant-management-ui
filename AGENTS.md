<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Commands

- `npm run dev` / `build` / `lint` — standard Next.js.
- No typecheck script; run `npx tsc --noEmit` manually.
- Tests: Vitest + jsdom + Testing Library. `npm run test` is **watch mode**; use `npm run test:run` for one-shot. Single file: `npx vitest run src/app/__tests__/page.test.tsx`. Tests live in `__tests__/` directories (not colocated with source files). `src/test/setup.ts` (registered as `setupFiles` in `vitest.config.mts`) polyfills `window.matchMedia` / `ResizeObserver` for jsdom — needed by sidebar (`useIsMobile`) and Base UI components; keep it environment-guarded (`typeof window !== "undefined"`) since some suites run in node env. jsdom does not run Testing Library auto-cleanup (no vitest `globals`), so scope DOM queries to the render's `container` or unmount between renders.
- Order when verifying: `lint`, then `tsc --noEmit`, then `test:run`.

## Stack quirks

- Next.js 16 + React 19 + Tailwind CSS **v4** — no `tailwind.config`; styling is CSS-based in `src/app/globals.css` (theme tokens live there). CSS is processed via `@tailwindcss/turbopack` (Turbopack rules in `next.config.ts`, which also enables `cacheComponents` and `partialPrefetching`).
- `components.json`: shadcn style **base-vega**, RSC on, lucide icons, base color neutral (brand-blue `--primary` is a custom token override on top of the vega defaults). Add UI primitives via the shadcn CLI into `src/components/ui`; do not hand-write them to match other registries.

## UI rules (hard rules)

Full reference: `docs/design-system.md`. The `ui-guidelines` skill (`.opencode/skills/ui-guidelines/`) carries the same rules — load it when doing UI work. The short version:

- **Tokens only** — never hardcode colors/radii/shadows/fonts in components; rebrand by editing the token values in `src/app/globals.css` (`:root` / `.dark`).
- **RTL discipline** — `fa` is RTL: use logical utilities (`ms/me`, `ps/pe`, `start/end`, `text-start/end`, `rounded-s/e`, `border-s/e`); never `ml/mr`, `pl/pr`, `left/right`, `text-left/right`.
- **Components** — primitives only via the shadcn CLI (`base-vega`) into `src/components/ui`; composed app components in `src/components` (kebab-case files); providers split into `<name>-context.ts` + `<Name>Provider.tsx`.
- **i18n** — no user-facing string literals in JSX; dictionary namespaces only (`src/internalization/dictionaries/`), loaders are server-only; `fa` dates via `date-fns-jalali` / `@daypicker/persian`.
- **Icon buttons need tooltips** — every icon-only button is wrapped in `Tooltip` → `TooltipTrigger render={<Button/>}` → `TooltipContent` (`src/components/ui/tooltip`) with text matching its localized `aria-label`; never a `title` attribute.
- **Row actions use the vertical ellipsis** — the row-action menu trigger is `EllipsisVerticalIcon` (lucide), never the horizontal `EllipsisIcon`.
- **Switch is always LTR** — `Switch` (`src/components/ui/switch.tsx`) renders its own `dir="ltr"` wrapper (the thumb's translate is physical and would overflow the track in RTL `fa`); never pass a `dir` prop per usage.
- **Loading state** — page-level loads never swap the page for a `Spinner`: render `<LinearLoading />` (`src/components/linear-loading.tsx`) at the top of the page content, keep filters `disabled` while pending, and show the table with skeleton rows; the empty/error states still replace content once loading settles. Spinners stay for in-place feedback (buttons, dialogs).
- **Verification gate** — `npm run lint` → `npx tsc --noEmit` → `npm run test:run` before declaring UI work done.

## Proxy (middleware)

- This Next.js version replaces `middleware.ts` with `proxy.ts` — the file is `src/proxy.ts` and the exported handler function is `proxy` (not `middleware`). Read the docs in `node_modules/next/dist/docs/` before touching it.
- `src/proxy.ts` redirects locale-less paths to a locale-prefixed path (cookie fallback → default `fa`), and skips `api`, `_next/static`, `_next/image`, and any path containing a dot via its matcher.

## Fonts

- Local fonts in `public/fonts`: `IRANSansWebFaNum` (fa, weights 200/300/400/500/700/900) and variable `Roboto` (en). Loaded via `next/font/local` in `src/app/[lang]/layout.tsx` as `--font-iran-sans` / `--font-roboto`; both are registered in `@theme inline` in `src/app/globals.css` (`font-iran-sans` / `font-roboto` utilities).
- The default sans is set per locale on `<html>` in `src/app/[lang]/layout.tsx` (`--font-sans` → `var(--font-iran-sans)` for fa, `var(--font-roboto)` for en). Custom `--*` style props need an `as CSSProperties` cast.

## Path aliases & layout

- `@/*` → `src/*`, `@utils/*` → `src/utils/*`. App Router pages in `src/app`, UI primitives in `src/components/ui`, app components in `src/components`, hooks in `src/hooks`, shared helpers in `src/lib`, cookie/locale helpers in `src/utils`, i18n config and dictionaries in `src/internalization`.

## API layer

- Backend ("engine") is a separate repo; dev address `http://localhost:8080/api` (engine `.env` `PORT=8080`, routes mounted at `/api/v1`), configured via `NEXT_PUBLIC_API_URL` in `.env.development` (gitignored) with a matching fallback in `src/utils/axios.ts`. Service paths are relative to the base, so they start with `/v1/...`.
- Engine-served static assets (stored paths relative to `static/`, e.g. user images `users/images/x.png`) resolve against `NEXT_PUBLIC_STATIC_URL` (dev default `http://localhost:8080/static`), falling back to the API origin + `/static`; use `getStaticAssetUrl` from `src/lib/static-url.ts`.
- Axios instance lives in `src/utils/axios.ts` (logging interceptors); shared API types in `src/utils/apiTypes.ts` (e.g. `ApiErrorPayload`).
- Tenant headers (`x-organization-id` / `x-workspace-id`) are injected automatically by a request interceptor when the holder in `src/services/tenant-headers.ts` has values; `ActiveWorkspaceProvider` syncs it from the URL-derived active org/workspace via `ActiveTenantSync` — a childless sibling rendered **before** the panel children, using `useLayoutEffect` so its sync always runs ahead of children's mount effects (React fires effects in tree order; a plain ancestor `useEffect` would fire last and race mount-time requests). Requests outside `(panel)` (auth) don't need tenant headers — the holder simply stays empty there. Interceptors run outside React, so read `useActiveWorkspace()` for rendering but never set headers per call — the holder is the source. Per-request opt-out via `{ metadata: { skipTenantHeaders: true } }`; explicitly-set headers are never overwritten.
- **Tenant-scoped query cache**: query keys do **not** carry tenant ids (they're scoped by the headers), so the same key resolves to different server data per tenant. `ActiveTenantSync` therefore calls `queryClient.removeQueries()` whenever the active org/workspace ids change (in the same layout effect, after syncing the headers) so no stale tenant data can render. The "identity" queries — exact keys `[USER_INFO_PATH]`, `[ORGANIZATIONS_PATH]`, `[WORKSPACES_PATH]` — are exempt: they hold cross-tenant user data and the active tenant itself is derived from them (clearing them collapses the tenant to null and re-triggers the clear in an endless loop). When adding a new cross-tenant query, add it to `IDENTITY_QUERY_ROOTS` in `ActiveTenantSync.tsx`; everything tenant-scoped gets cleared and refetched automatically.
- Feature-scoped zod schemas and API services are co-located inside the route group they serve: `src/app/<route-group>/schemas/` and `src/app/<route-group>/services/` (see `(auth)`); cross-feature providers stay in `src/services`.
- **Generated OpenAPI types** (single source of truth for request/response shapes): `npm run api:pull` fetches the engine's spec (`{API_BASE}/v1/doc`; engine dev server must be running; `ENGINE_SPEC_URL` overrides) into the committed snapshot `src/api-spec/engine-openapi.json`, and `npm run api:generate` turns it into `src/api/generated/api.d.ts` (openapi-typescript). The engine registers no reusable components, so types are read through the `operations` accessors in `src/api-spec/api-operations.ts` (`ApiJsonResponse<"opId">`, `ApiJsonResponse<"opId", 201>`, `ApiRequestBody`, `ApiPathParams`; 171 clean operationIds exist in the spec).
- **Contract layering**: service type aliases are re-pointed onto the generated types; the hand-written zod schemas stay as the **runtime validation layer** (services `.parse()` responses) and are locked to the generated shapes by the mutual-assignability assertions in `src/api-spec/contract-checks.ts` — `npx tsc --noEmit` fails per-operation when the engine drifts. When a check fails, fix the zod schema (or re-pull the snapshot), never the checks. Engine quirks to keep in mind: the members join embeds a workspace **without** `minorUnits` (use the `omit` variant), and `z.record` over enum keys must be `z.partialRecord` (the engine may omit ungranted roles). Multipart bodies (`z.file()`) are excluded from the checks — the generated document renders binary fields as `string`.
- Two limitations of the checks: they can't catch the engine gaining **optional** request-body fields (assignability tolerates them — read the snapshot diff in review for those), and they assert shapes, not HTTP semantics.
- **Permissions** gate mutations with `canWorkspace(permission)` from `permissions-context`; the permission catalog in `(panel)/workspaces/services/permission-service.ts` mirrors the engine's `src/utils/roles-permissions/` files (`organizationPermissions.ts` / `workspacePermissions.ts` for the level strings, `domainPermissions.ts` for the workspace domains, in the engine's own order) — extend it when a domain gains permissions, never invent strings.
- **Read/navigation gating**: page reads are gated with `PermissionGate` (`(panel)/components/PermissionGate.tsx`) — pages mount it around their client content so a deep link never fires unauthorized queries; it renders `AccessDenied` (strings in the `shared` dictionary, `accessDenied.*`) when `canWorkspace` denies and nothing while the catalog or the workspace role is still loading. Gated pages: `dining-view` + `floor/*` → `floor:read`, `menu/*` → `catalog:read`. `members` / `workspace-members` / `organizations` / `workspaces` are **not** gated — the engine answers those lists by membership, not by a permission grant. The sidebar mirrors this: `NavMainItem` carries an optional `permission` (workspace-level) and `AppSidebar` filters items with `canWorkspace` before rendering (`getNavItems` in `(panel)/utils/nav-items.ts` assigns them; settings items stay ungated).
- `PermissionsProvider` resolves the active workspace role mirroring the engine's `workspaceRoleMiddleware`: organization owners hold the implicit workspace `admin` role even without an explicit workspace membership row, and a failed role lookup renders `FullScreenError` like a failed catalog fetch (a silent denial would gate everything).
- **Prices** are integer minor units everywhere in the engine; format and parse them only through `src/lib/format-money.ts` (`formatMinorUnits` for display with the workspace `currency`/`minorUnits` + locale tag, `parseMinorUnits` for form input → minor units, `minorUnitsToInputString` for prefilling an input).
- Forms use React Hook Form + `zodResolver` with the shadcn `<Field />` pattern (`Controller` + `data-invalid`/`aria-invalid`/`FieldError`); mutations via `@tanstack/react-query`. Toast feedback via `sonner` (Toaster defaults: top-center, `text-base`, `size-5` icons — sonner's injected CSS sets 13px, so size overrides need the `!` modifier).

## Backend API reference (opencode)

- The engine repo is registered as the opencode reference `engine` (`opencode.json` → `../restaurant-management-engine`) — read-only; never edit engine files from this project.
- The OpenAPI snapshot (`src/api-spec/engine-openapi.json`) and the generated types (`src/api/generated/api.d.ts`) are the primary contract for frontend zod schemas and services — re-pull (`npm run api:pull`) after engine changes and read the generated types via `src/api-spec/api-operations.ts` accessors. The engine route files (`src/v1/api/routes/*.ts`) remain the fallback when the spec lacks detail (e.g. behavior, validation semantics). Mirror response shapes exactly; never invent endpoints.
- Check mounting order in the engine's `src/v1/api/index.ts`: routes registered after the tenant middlewares require `x-organization-id` / `x-workspace-id` headers.
- While the engine dev server runs, the live OpenAPI spec is at `http://localhost:8080/api/v1/doc` (Swagger UI at `/api/v1/doc/ui`); extra engine docs: `docs/api.md`, `docs/architecture.md`, `docs/data-model.md`.

## Event stream (`(panel)/services/event-stream/`)

- **One SSE connection per panel**: `EventStreamProvider` is mounted in the panel layout inside `ActiveWorkspaceProvider` (after `PermissionsProvider`), consuming the engine's `GET /v1/workspace/events`. Native `EventSource` can't send cookies/tenant headers, so the stream is a `fetch` body parsed by hand (`sse-connection.ts`): every message's `id` (the event seq) advances the cursor, reconnects always pass `since=<lastSeq>` to replay missed events, and failures reconnect with capped exponential backoff (401 included — the stream self-heals when the session returns). Statuses (`idle`/`connecting`/`open`/`retrying`) are exposed via `useEventStream()` for future UI badges.
- **Tenant switching** re-keys the connection (effect deps are the active org/workspace ids); the last seq survives the switch — `domain_events.seq` is a global cursor across workspaces. Tenant headers are read from the holder (`getActiveTenant()`) at every (re)connect, never captured; the provider must stay after `ActiveTenantSync` in tree order so the holder is synced before the first connect.
- **Routing**: received envelopes go through the domain event router (`domain-event-router.ts`), which matches event types against patterns — exact dotted type, `domain.*` prefix match, or bare `*`. Dispatch mirrors the engine bus: synchronous, never throws, handlers may unsubscribe mid-dispatch.
- **Cache invalidations**: `event-invalidations.ts` is the central pattern → react-query invalidation registry (the phase-one consumer, subscribed by the provider). Extend it when a feature gains an event surface; events without a UI (`order.*`, `kitchen.*`, purchase orders, stock counts, recipes, depletion links) are deliberately absent. Static query-key roots (`[CATALOG_ITEMS_PATH]`) invalidate by prefix; dynamic per-entity keys (e.g. `[getItemVariantsPath(itemId)]`) are reached with predicate invalidations (`isItemScopedQuery`). Payloads are notification-only — never merge payload data into client state; refetch through normal GETs.
- **Feature subscriptions** use `useDomainEvents(patterns, handler)` from `event-stream-context.ts` — the handler is kept in a ref (redefinable per render without resubscribing) and must be synchronous and non-throwing. Envelope parsing (`domain-event.ts`) drops malformed messages but still consumes their seq.
- When the engine gains new domain event types, nothing is required here — but audit `event-invalidations.ts` for the new domain's invalidation keys.

## Dining view (`dining-view`)

- First-level workspace page (sibling of `floor/`): one section's floor map per selection, tables placed by drag (`@dnd-kit/react`, snap + restrict modifiers) or click-to-place from the tray; arrangement commits through optimistic `updateTable` calls gated by `floor:table:update`.
- **`posX`/`posY` are grid cells, not pixels** — a frontend convention on top of the engine, documented in `dining-view/utils/canvas-coordinates.ts`. Cell size is `GRID_CELL_PX` (30px); the canvas **and its scroll wrapper** render `direction: ltr` because cell coordinates are physical — an RTL scroll container anchors `scrollLeft` to the right edge, which breaks viewport-center placement (same trick as `Switch`), and card positions live on the CSS `translate` property so dnd-kit's drag `transform` composes with them.
- The engine stores no width/height: canvas size derives from `seatCount` (`utils/table-size.ts`). Removing a table from the map sets `posX`/`posY` to `null` (never `deleteTable`, which archives); placing an unassigned table assigns it to the selected section.
- **State colors + sidebar**: card backgrounds and the corner badge come from the `--table-state-*` tokens via the single registry in `utils/table-states.ts` (cards, badge, help legend and filter chips all read it — see `docs/design-system.md`). The floating end sidebar (`components/sidebar/`) has Table (selected-table info + state-legal actions from `utils/table-actions.ts`, wired to the engine ops through `services/table-ops-service.ts` — seat opens a party-size dialog, walk out requires a reason, merge/split cover the structural actions; the party-size/elapsed fields stay dashes because the engine does not expose them on the grid), Help (legend) and Filters tabs (`utils/filter-tables.ts` filters the map and tray live; clearing/removing only touches the visible set). Selection is allowed for every role; only arranging and the ops are permission-gated.

## Floor (`floor`)

- First-level workspace pages: `floor/sections/` (list + create/edit/archive/restore, page gated with `floor:read`) and `floor/tables/`. Mutations carry their own `floor:section:*` / `floor:table:*` grants.
- **Section drag ordering** commits through the batch `PATCH /sections/reorder` (`reorderSections`, full ordered `sectionIds` list — archived sections included — → positions 0..n-1, 409 on a stale list mapped to `sections.toasts.errors.staleOrder`); on success the parsed response is written through to the cache so the position column and a following drag read the authoritative state.

## Menu (`menu`)

- First-level workspace pages: `menu/categories/`, `menu/items/`, `menu/modifier-groups/`, `menu/stations/`. The item editor composes its sub-features as panels in `menu/components/` (variants, availability windows, sold-out flags, modifier-group attachment).
- Catalog mutations are permission-gated with the `catalog:*` strings already in the workspace permission catalog (`catalog:category:*`, `catalog:item:*`, `catalog:modifier:*`, `catalog:availability:*`, `catalog:station:*`).
- Services and zod schemas are co-located in `menu/services/` / `menu/schemas/` with `catalog-<domain>-*` naming; engine paths sit under `/v1/workspace/catalog/...`.
- **Kitchen stations** (`menu/stations/`): list + create/edit/**hard delete** (no archive state — items routed to a deleted station lose their routing via the set-null FK). **Drag ordering commits through the batch `PATCH /stations/reorder`** (`reorderStations`, full ordered `stationIds` list → positions 0..n-1, 409 on a stale list) — the same shape as the categories/sections reorders; the per-row `updateStation(id, { position })` route stays for direct edits (position is the routing config — the station first by position is the default station items without a station route to). Station CRUD errors: name uniqueness is 409; delete has no 409.
- `catalog-settings-service.ts` is the **read-only** helper (tax classes + kitchen stations) the item form consumes; station CRUD lives in `catalog-station-service.ts`, and both share the entity schema from `catalog-station-schema.ts`.
- Item images upload through `updateMenuItemImage` (multipart — excluded from the contract checks) and render via `getStaticAssetUrl`. Dictionary namespace: `menu`.

## Reservations

- First-level workspace page: `reservations/` — the floor's planning records. Page reads are gated with `floor:read`; mutations with `floor:reservation:create|update|delete` (seating is an update grant).
- Services and zod schemas are co-located in `reservations/services/` / `reservations/schemas/`; engine paths sit under `/v1/workspace/floor/reservations`. Dictionary namespace: `reservations`; sidebar label `reservations` under `shared.sidebar.main` (nav: first-level item, `ReservationIcon`).
- **Lifecycle**: `pending → confirmed → seated` (seating happens only through the `seatReservation` endpoint — `updateReservation` accepts `confirmed|cancelled|no_show` only); `seated/cancelled/no_show` are terminal, so the row menu drops edit/transitions there and keeps delete only.
- **Seat dialog** lists free + active + unmerged tables from the shared `getTables` query (same `[FLOOR_TABLES_PATH]` key as the floor pages — one fetch serves all). Over-capacity seating needs the override switch **and** a mandatory reason; after a seat both the reservation and table caches invalidate (the table flips to seated). The dialog remounts per reservation via a `key` instead of a reset effect (`set-state-in-effect` lint).
- **Schedule field**: Jalali popover calendar + `HH:MM` time input; the ISO `scheduledFor` round-trips through plain `date-fns` `parseISO`/`format` — jalali formatters would emit jalali years into engine-bound values. The local `DateField` mirrors the menu availability form's pattern.
- Terminal reservations 409 on any update/seat — the list maps that to the `reservations.toasts.errors.conflict` toast and invalidates the list.

## i18n (hard-won)

- Locales: `fa` is default (RTL, Jalali calendar); `en` is also active (LTR). Use `date-fns-jalali` / `@daypicker/persian` for fa date work, not plain `date-fns`/`react-day-picker`.
- Config in `src/internalization/localications.ts` (note the misspelling — don't "fix" without renaming imports). Dictionaries per namespace: `src/internalization/dictionaries/<namespace>/` containing `fa.json`, `en.json`, and a `dictionary.ts` that imports `server-only` and exports `getDictionary(locale)`. Dictionary types are derived from the **`fa` JSON shape** (so an `en.json` that drifts from `fa.json` fails typecheck at build).
- Shared dictionaries (`meta`, `shared`, `settings`, `shortcuts`) reach client components via `<DictionaryProvider>` (`src/services/DictionaryProvider.tsx`, split into `dictionary-context.ts`), mounted in `src/app/[lang]/layout.tsx` — server layout calls the `server-only` loaders and passes the plain objects as props; consume with `useDictionary()` from `src/services/dictionary-context.ts`. To share another namespace: add the dictionary namespace, import its `Dictionary` type in `dictionary-context.ts` (type-only — erased, so `server-only` never leaks), add a prop/context key, and pass it in the `[lang]` layout.
- Adding translated strings = create a new namespace directory in that pattern; loaders are server-only so dictionaries cannot leak into client components.
- Zod default validation messages are English — never let them surface in the UI. Build form schemas through a factory that takes localized messages from the dictionary (see `createSignInFormSchema` in `(auth)/schemas/sign-in-schema.ts`).

## Inventory

- First-level workspace pages: `inventory/ingredients/`, `inventory/stock/`, `inventory/suppliers/`, `inventory/unit-conversions/` (group grows per §3.9 of `docs/implementation-plan.md`; sidebar group hangs on `inventory:read`). Services and zod schemas co-located in `inventory/services/` / `inventory/schemas/`; engine paths sit under `/v1/workspace/inventory/...`. Dictionary namespace: `inventory` (`ingredients.*`, `stock.*`, `suppliers.*`, `conversions.*`).
- **Suppliers have no delete**: removal is deactivation — `updateSupplier(id, { isActive: false })` behind a confirm dialog; archived rows offer reactivate straight from the row menu. The ingredient form's supplier select reads through `getSuppliers` in `inventory-supplier-service.ts` (one `[INVENTORY_SUPPLIERS_PATH]` cache key serves the form and the suppliers list).
- **Stock is read-only**: `getStock({ belowPar })` serializes the filter to the wire string `"true"` and omits it when unset; the below-par toggle keeps a separate cache entry (`[INVENTORY_STOCK_PATH, "belowPar" | "all"]`). Rows embed the ingredient + `onHand`/`parQuantity`/`reorderThreshold`; quantities render with `Intl.NumberFormat(localeTag, { maximumFractionDigits: 4 })` + the per-row base unit from `stock.units` (on-hand can be fractional — it's a ledger sum, not money).
- **Delete is delete-or-archive**: `deleteIngredient` never 409s — the response's `isActive` flag tells hard-deleted (`true`) from archived (`false`); the list toasts `toasts.deleted` vs `toasts.archived` from it. Base-unit change is 409 once movements exist; both 409 causes share the engine's generic `CONFLICT` code, so `IngredientForm` disambiguates from its own state (`variables.baseUnit !== ingredient.baseUnit` → `errors.baseUnitLocked`, else `errors.nameConflict`).
- **Conversions are declare-once config**: no update route (delete + re-declare), create/delete/seed all ride `inventory:ingredient:update`, and the system-unit seed is a **bodyless** POST returning `{ system: { added, skipped, total } }` — the list surfaces `seedSystem.seeded` via `formatTemplate` with Latin digits (the codebase passes `String(n)` into templates, never localized digits).
- **Testing Base UI `Select` in jsdom**: trigger opens on plain `fireEvent.click`, but an option commits only on the press sequence — `fireEvent.pointerDown(option)` then `fireEvent.click(option)` (bare clicks are dropped as invalid mouse clicks unless the item is highlighted). Row dropdowns differ: plain `fireEvent.click` works there, and the row-menu delete must click the confirm `AlertDialog` button before the mutation fires. The Base UI `Switch` renders disabled state as `aria-disabled`/`data-disabled` (assert with `toHaveAttribute("aria-disabled", "true")`, not `toBeDisabled()`), and a wrapped `<label>` duplicates the switch's accessible name — query with `getByRole("switch", { name })`.
- Body zod schemas must mirror the generated OpenAPI **optionality** exactly (`createIngredientBodySchema` keeps `costPerBaseUnit`/`supplierId` optional) — the contract checks assert mutual assignability in both directions.

## Versioning & releases

- Versioning is SemVer (`MAJOR.MINOR.PATCH`), tracked in `package.json` `version` and mirrored by `.release-please-manifest.json` — these are maintained by release-please, never edited by hand.
- Commits/PR titles follow [Conventional Commits](https://www.conventionalcommits.org): `feat:`, `fix:`, `chore:`, `docs:`, etc. (scope optional). `feat:` → MINOR, `fix:` → PATCH, `BREAKING CHANGE:` footer → MAJOR.
- Releases are automated by release-please (`.github/workflows/release-please.yml`): it opens/updates a Release PR with the version bump + `CHANGELOG.md` entries; a release happens when a human merges that PR. Do not bump versions or write changelog sections manually.
- This requires the repo setting "Allow GitHub Actions to create and approve pull requests" (Settings → Actions → General → Workflow permissions); if it gets disabled (or overridden by an org-level policy), release-please fails with "GitHub Actions is not permitted to create or approve pull requests".
- The app version is injected at build time: `next.config.ts` reads `package.json` and exposes it as `process.env.APP_VERSION` (via the `env` config, always bundled). Read it in app code through `getAppVersion()` from `src/lib/version.ts` (fallback `"unknown"` when unset); UI display is available via `<AppVersion />` in `src/components` (not mounted on any page yet).

## Conventions (hard rules)

1. Always create a `__tests__` directory inside the directory being tested (e.g. tests for `src/utils/cookies.ts` go in `src/utils/__tests__/`).
2. Export at the end of the file when there are multiple exports.
3. Always export types separately (a dedicated `export type { ... }` statement, not inline with value exports).
4. Create React components with files named after the component in kebab-case (e.g. `src/components/app-version.tsx`); provider components keep PascalCase filenames (see rule 5).
5. Providers are always split into two files: `<name>Context` and `<name>Provider`. Only the provider is a React component (PascalCase file, e.g. `src/internalization/LocaleProvider.tsx`); the context file is a plain `.ts` module (kebab-case, e.g. `src/internalization/locale-context.ts`) that creates the context and its utilities (context object, hook, types).
6. Keep docs in sync: if a change makes `README.md` or any section of this file outdated, update it, and document any new setup, conventions, or features worth remembering in the appropriate place (`README.md` for user-facing setup, `AGENTS.md` for agent-facing conventions) in the same change set.
7. Doc audit after significant milestones (new route group, new infrastructure, dependency changes, or an accumulation of feature work): re-scan the project and verify every claim in `README.md` and this file against reality — update stale claims, document missed additions, and prune over-grown sections. Don't audit after every small change.
