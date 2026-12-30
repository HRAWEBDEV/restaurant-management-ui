# Implementation Plan — UI Pages & Functionalities

Derived from the engine's API surface (171 operationIds across 34 route files in
`restaurant-management-engine/src/v1/api/routes/`), its permission model, and the
state machines documented in `restaurant-management-engine/docs/`. The committed
spec snapshot `src/api-spec/engine-openapi.json` (via `npm run api:pull`) is the
contract source of truth; this plan describes pages, not wire shapes. This is the
source-of-truth plan for every page we will implement.

---

## 1. Current state (what is already built)

| Area | Status |
| --- | --- |
| Auth (sign-in / sign-up, session) | ✅ Built |
| Organizations list + create + logo, members, role management | ✅ Built |
| Workspaces list + create/edit dialog, members | ✅ Built |
| Invitations (send / inbox accept–decline) | ✅ Built (org side + dialogs) |
| Panel shell: sidebar, workspace switcher, search, bookmarks, settings dialog (appearance / language / shortcuts / devices / invitations inbox), theme, RTL | ✅ Built |
| Tenant header sync, permissions provider, user provider, history, shortcuts | ✅ Built |
| Menu: categories page (CRUD, drag reorder, archive) | ✅ Built |
| Menu: items page (paginated grid, server filters, create/edit, archive, image upload) | ✅ Built |
| Menu: modifier-groups page (groups CRUD, per-group modifiers CRUD, nesting attach/detach) | ✅ Built |
| Menu: item editor dialog (`menu/items` row actions open it per tab; variants CRUD, modifier-group attach/detach, availability windows, 86 switch) | ✅ Built |
| Reservations page (list, create/edit, lifecycle transitions, seat with capacity override, hard delete) | ✅ Built |
| Inventory: ingredients page (CRUD, supplier join, delete-or-archive toast, cost in minor units) | ✅ Built |
| Inventory: unit-conversions page (directional list, create, delete, bodyless system-unit seed) | ✅ Built |
| Inventory: suppliers page (create/edit, no delete — deactivate/reactivate via `isActive`) | ✅ Built |
| Inventory: stock page (read-only on-hand projection, below-par toggle, movement-type legend) | ✅ Built |
| Inventory: waste-adjustments page (shared waste/adjustment movement form, ingredient-prefilled unit, 409 → conversion hint) | ✅ Built |
| Inventory: par-levels page (full-state PUT editor over the stock projection, removal confirm, per-row `par_level` history) | ✅ Built |
| Inventory: recipes page (versioned BOMs, revise-as-new-version, variant scope change, 409 → combined conflict toast) | ✅ Built |
| Inventory: purchase-orders page (create wizard with conversion-aware line units + minor-unit costs, status machine from row menu/detail, additive receive dialog) | ✅ Built |
| **Workspace home** | ❌ Placeholder (`<>test</>`) |
| **Inventory (rest of §3.9)** | ❌ modifier-links, counts not started |
| **POS / orders / kitchen / dashboard** | ❌ Not started |

Current sidebar nav (`(panel)/utils/nav-items.ts`): `dining-view`,
`reservations`, `floor` (→ sections, tables), `menu`
(→ items, categories, modifier-groups), `inventory`
(→ ingredients, recipes, stock, purchase-orders, waste-adjustments,
par-levels, suppliers, unit-conversions — the group grows as §3.9 pages
land), `settings`
(→ organizations, workspaces, members, workspace-members).
This plan expands that list with the rest of `inventory` and later
`new-order` / `orders` / `kitchen`.

### URL convention

All operational pages live under
`/[lang]/(panel)/[organizationSlug]/[workspaceSlug]/…` so the active org/workspace
is URL-derived (as today). `fa` is the default locale, RTL, Jalali dates.

---

## 2. Engine surface summary (what we can build against)

| Domain | Engine status | Feeds UI |
| --- | --- | --- |
| Auth, profile, sessions | Built | Account pages |
| Organizations / workspaces / members / invitations | Built | Settings pages |
| Permissions catalog (`GET /permissions`) | Built | Role gating in UI |
| Catalog (categories, tax classes, stations, items, variants, modifier groups + nesting, attachments, availability, 86) | Built | Menu management + POS |
| Composite POS menu (`GET /workspace/catalog/menu`) | Built | POS ordering |
| Floor (sections, tables, state machine, seat, merge/split, layout, reservations) | Built | Dining view, tables rack, reservations |
| Orders (lifecycle, items, coursing, void/comp, discounts, checks) | Built | POS + orders list |
| Public order status (token, no auth) | Built | Guest status page |
| Kitchen (tickets, start/bump/recall/reroute) | Built | KDS screen |
| Inventory (ingredients, conversions, stock ledger, waste/adjustments, suppliers, POs, recipes, modifier depletion links, par levels, counts) | Built (depletion wired) | Inventory pages |
| Activity log, SSE events, webhooks | Built | Settings pages + live updates |
| **Payments, staff/labor, reporting** | **Not built yet** | **Out of scope — do not build pages** |

**Phase-numbering cross-reference** (the engine's `docs/plan.md` phases and this
plan's build order do not use the same numbers — always disambiguate):

| UI build order (§5) | Engine phase (`docs/plan/`) |
| --- | --- |
| 1 — Catalog back office | Phase 1 (catalog schemas) |
| 2 — Floor | Phase 3 (floor) |
| 3 — Orders | Phase 4 (orders) |
| 4 — Kitchen | Phase 5 (kitchen) |
| 5 — Inventory | **Phase 2 (inventory & recipes)** |
| 6 — Workspace settings depth | Phase 0 tenancy surface (built) |
| 7 — Account | Phase 0 identity surface (built) |
| 8 — Dashboard | aggregate read over built phases |
| — (out of scope) | Phases 6 (payments), 7 (staff), 8 (reporting), 9 (platform) |

### Global rules that shape every page

- **Tenancy headers** (`x-organization-id` / `x-workspace-id`) are injected by the
  axios interceptor from `tenant-headers.ts`; operational pages must render inside
  `ActiveWorkspaceGate` so the holder is populated before requests fire.
- **Zones:** session-scoped (orgs/users/workspaces/inbox), org-scoped
  (`x-organization-id`: org invitations, org user creation), workspace-scoped
  (everything operational — requires both headers).
- **Money** is integer minor units everywhere; format via workspace
  `currency` + `minorUnits` (ISO exponent 0–4). Tax rates are basis points (825 = 8.25%).
- **Errors:** `{ message, code, description? }`; 401 not signed in, 403
  forbidden/missing tenant header, 404 (hides existence from non-members), 409 conflict.
- **List shapes:** only `getMenuItems` is offset-paginated (`limit` default 50,
  `offset`, `total`). Activity feed and webhook deliveries use keyset cursor
  (`before` = last-seen id). **Everything else is a flat array** — no pagination needed.
- **SSE:** `GET /workspace/events` — browser `EventSource` cannot send tenant
  headers/cookies → build a **fetch-based SSE client**. Payloads are
  notification-only; react by refetching the relevant query (`@tanstack/react-query`
  invalidation keyed on event type). `since` / `Last-Event-ID` for resume.
- **Validation limits for forms:** names ≤100 (tables ≤50), phones ≤30–50,
  notes ≤2000 (line-item note ≤500), reasons ≤255 (void/comp/discount/waste)
  or ≤500 (table transitions), order-line quantity 1–999, percent discount
  ≤10000 bp, images ≤2 MB png/jpeg/webp, password ≥8, username 3–30.
- **Optimistic concurrency & idempotency** (orders only): mutations send `version`
  (409 on mismatch) and optionally `Idempotency-Key` (replay-safe; reuse with a
  different body → 409).

---

## 3. Pages to implement

### 3.0 Workspace home — Dashboard

**Route:** `[organizationSlug]/[workspaceSlug]/` (replace the placeholder)

- At-a-glance cards: today's reservations, active orders (by type/status),
  tables by state, below-par stock count, open POs.
- Quick actions: New order, Seat walk-in, New reservation.
- Live: invalidates from SSE (`order.*`, `floor.*`, `inventory.*`).
- Endpoints: `listOrders`, `getFloorGrid`, `getReservations`, `getStock` (`belowPar=true`),
  `getPurchaseOrders`, `getTickets`.

---

### 3.1 Dining View (floor operations)

**Route:** `[organizationSlug]/[workspaceSlug]/dining-view` *(nav already exists)*

Interactive floor grid — the host/manager screen.

- Render sections → tables from `getFloorGrid` (position layout, merged children hidden).
- Table tile shows: name, seats, **state** (`free | seated | ordered | bill_requested | dirty`), party size, elapsed time since state change.
- **Walk-in seating:** pick a free table → `seatTable { partySize }` (only free→seated entry).
- **Merge / split:** drag or picker → `mergeTables` / `splitTable` (perms `floor:table:merge|split`).
- **State transitions:** `transitionTableState { to, reason? }` — reason mandatory for the walk-out edge (`seated → free`).
- **Saved layout mode:** drag-and-drop editor → `saveLayout` (bulk PUT of `{tableId,posX,posY}`).
- Live: SSE `floor.table.*` revalidates the grid; append-only history is server-side.
- Endpoints: `getFloorGrid`, `getSections`, `seatTable`, `mergeTables`, `splitTable`,
  `transitionTableState`, `saveLayout`.

### 3.2 Tables Rack (management)

**Route:** `[organizationSlug]/[workspaceSlug]/tables-rack` *(nav already exists)*

- Sections: list/create/edit/archive (`createSection`, `updateSection`, `deleteSection` — archive).
- Tables: CRUD incl. section assignment, seat count, position; archive only when free & unmerged (409 otherwise).
- Every table incl. archived/merged via `getTables` (unlike the operational grid).
- Endpoints: `getFloorGrid`, `getTables`, `createTable`, `updateTable`, `deleteTable`,
  `getSections`, `createSection`, `updateSection`, `deleteSection`.

### 3.3 Reservations

**Route:** `[organizationSlug]/[workspaceSlug]/reservations`

- List (earliest scheduled first) with status chips; Jalali date pickers for `scheduledFor`.
- Create/edit: `guestName` (1–100), `guestPhone` (≤30), `partySize ≥1`, `tableId?`, `notes?` (≤2000).
- Lifecycle buttons per status map: pending → confirm/cancel/no-show; confirmed → seat/cancel/no-show; `seated` terminal (via seat endpoint).
- **Seat:** choose a free table → `seatReservation { tableId }`; capacity check (`seatCount ≥ partySize`) with override + mandatory reason.
- Delete = hard delete (planning record) with confirm.
- Endpoints: `getReservations`, `createReservation`, `getReservation`, `updateReservation`, `deleteReservation`, `seatReservation`.
- Status enum: `pending | confirmed | seated | cancelled | no_show` — terminal = frozen.

---

### 3.4 New Order / POS (order entry)

**Route:** `[organizationSlug]/[workspaceSlug]/new-order` *(nav already exists)*

The most complex page. Powered by **one poll snapshot**: `getPosMenu`
(active categories → orderable items → variants → flat-by-parent modifier tree,
max 3 levels, server-filtered for archived/86/out-of-window).

- **Order type** selector: `dine_in | takeaway | delivery`.
  - Dine-in requires selecting a **seated** table (`createOrder { tableId }`).
  - Customer name/phone attach (`updateOrderCustomer`).
- **Cart:** menu item → variant → modifiers (respect group `minSelects`/`maxSelects`,
  nested groups up to depth 3) → quantity (1–999), seat number, per-line note (≤500).
  Prices are raw deltas; totals resolve server-side — **never compute money client-side for submission**.
- **Add items** (`addItems { version, items[] }`) → lands on first open check.
- **Courses:** create named courses (`createCourse`), assign lines, **fire on demand**
  (`fireCourse` — also flushes courseless "fire with next" lines; first fire flips order
  to `in_progress`). Show fired/unfired split visually.
- **Checks:** create (`createCheck`), split by lines (`splitCheck`), merge (`mergeCheck`),
  move a line to another order (`transferItem` → returns both orders).
- **Voids / comps / discounts:** reason-coded modals (reason ≤255 mandatory);
  percent = basis points ≤10000, amount = minor units; approver = session user.
  Perms: `order:item:void`, `order:item:comp`, `order:discount:apply`.
- **Lifecycle:** place (`placeOrder` — drives table seated→ordered),
  cancel only while nothing fired (409 otherwise), edit/remove items **pre-fire only**.
- Every mutation sends `version`; every send of a cart batch carries `Idempotency-Key`.
- Endpoints: `getPosMenu`, `listOrders`, `createOrder`, `placeOrder`, `cancelOrder`,
  `getOrder`, `addItems`, `editItem`, `removeItem`, `voidItem`, `compItem`,
  `createCourse`, `fireCourse`, `addDiscount`, `createCheck`, `splitCheck`,
  `mergeCheck`, `transferItem`, `updateOrderCustomer`, `updateOrderNotes`.

### 3.5 Orders List

**Route:** `[organizationSlug]/[workspaceSlug]/orders`

- Flat list, newest first; filters: `status`, `type`, `tableId` (query params).
- Status chips: `draft | open | in_progress | completed | cancelled`; type icons;
  per-workspace order number; check/status summary.
- Row → order detail (drawer or dedicated page `[workspaceSlug]/orders/[orderId]`):
  full aggregate from `getOrder` — line items with frozen modifier snapshots,
  courses, checks with line assignments, discounts.
- Detail supports the same mutations as the POS (void/comp/discount/checks) for
  after-the-fact management; state-guarded buttons per the lifecycle machine.
- Endpoints: `listOrders`, `getOrder` + the mutation set from §3.4.

### 3.6 Kitchen Display (KDS)

**Route:** `[organizationSlug]/[workspaceSlug]/kitchen`

Full-screen, touch-first. Tickets are created by the engine on course fire — the page is read + transitions only.

- **Queue view** (`getTickets`, default active states `queued|preparing|ready`,
  oldest first) with station filter; per-item elapsed timers.
- Ticket card: routed station, order number, items with frozen snapshots (name,
  variant, modifiers, quantity, seat).
- Actions: **Start** (`startTicket`), **Item start/bump** (`startItem`/`bumpItem`
  — ticket auto-flips when all items ready), **Ticket bump** (1st → ready, 2nd → served/expo),
  **Recall** (served → recalled, 30-minute window — disable the button beyond it),
  **Re-route** item to another station (`rerouteItem { stationId }`, un-bumped only).
- Ticket state enum: `queued | preparing | ready | served | recalled`.
- Live: SSE `kitchen.ticket.*` revalidates; elapsed timers tick client-side.
- Endpoints: `getTickets`, `startTicket`, `bumpTicket`, `recallTicket`,
  `startItem`, `bumpItem`, `rerouteItem`; station list from `getStations`.

### 3.7 Public Order Status (no auth)

**Route:** outside the panel — `/[lang]/status/[token]` (or `[lang]/(public)/order-status/[token]`)

- Token IS the credential. Minimal read-only card: order number, status, type,
  customer name — from `getOrderStatus` (`/workspace/orders/public/{token}`).
- Shared dictionary strings only; no tenant headers, no auth.
- Poll every ~15s (or link QR from POS to generate traffic).

---

### 3.8 Menu Management (catalog back office)

**Route group:** `[organizationSlug]/[workspaceSlug]/menu/…`

All workspace-scoped; DELETE = **archive** (categories, items, modifier groups, modifiers)
vs **hard delete** (tax classes, variants, stations). Every mutation writes audit + `catalog.*` events.

| Sub-page | Functionality | Endpoints |
| --- | --- | --- |
| `menu/categories` | CRUD + **drag reorder** (`reorderCategories` — full ordered list, 409 on stale/dup) + archive; name 1–100, 409 name conflict | `getCategories`, `createCategory`, `updateCategory`, `archiveCategory`, `reorderCategories` |
| `menu/items` | Paginated grid (`limit` default 50 — the **only** paginated list): filters `categoryId`, `active`, `q`; create/edit (name, description, category, tax class, station, `basePrice` in minor units); archive; image upload ≤2 MB (`updateMenuItemImage` — shows `previousImage`) | `getMenuItems`, `createMenuItem`, `getMenuItemById`, `updateMenuItem`, `updateMenuItemImage`, `archiveMenuItem` |
| `menu/items` (editor dialog) | **Item editor dialog** (opened from the items grid row actions, one entry per tab) with tabs: basics; **variants** (name, signed `priceDelta`, default — first is default, can't unset, hard delete); **modifier groups** attach/detach; **availability windows** (`daysOfWeek` 0–6 Sun-first, `HH:MM` start/end, overnight wrap when end < start, seasonal `effectiveFrom/Until`; **immutable — delete & recreate**); **86 switch** (`setSoldOut { until? }` auto-expiry / `restockMenuItem`) | `getItemVariants`, `createItemVariant`, `updateItemVariant`, `deleteItemVariant`, `getItemModifierGroups`, `attachModifierGroup`, `detachModifierGroup`, `getAvailabilityWindows`, `createAvailabilityWindow`, `deleteAvailabilityWindow`, `setSoldOut`, `restockMenuItem` |
| `menu/modifier-groups` | CRUD (`name`, `minSelects ≥0`, `maxSelects?` null = unlimited; required = min>0; merged rules keep min ≤ max); archive; **per-group modifiers** CRUD (name, signed `priceDelta`); **nesting** (`getChildModifierGroups` / attach child — 409 self-nest, cycle, depth > 3, duplicate pair; detach) | `getModifierGroups`, `createModifierGroup`, `updateModifierGroup`, `archiveModifierGroup`, `getGroupModifiers`, `createModifier`, `updateModifier`, `archiveModifier`, `getChildModifierGroups`, `attachChildModifierGroup`, `detachChildModifierGroup` |
| `menu/settings` | **Tax classes** (name, rate in basis points, `isDefault`; first is default; can't unset default — promote another; hard delete promotes oldest; oldest-first list) · **Kitchen stations** (name; hard delete → items lose routing via set-null) | `getTaxClasses`, `createTaxClass`, `updateTaxClass`, `deleteTaxClass`, `getStations`, `createStation`, `updateStation`, `deleteStation` |

Static asset URLs for item/user images resolve via `getStaticAssetUrl`
(`NEXT_PUBLIC_STATIC_URL`, dev `http://localhost:8080/static`).

---

### 3.9 Inventory (back office)

**Route group:** `[organizationSlug]/[workspaceSlug]/inventory/…`

| Sub-page | Functionality | Endpoints |
| --- | --- | --- |
| `inventory/ingredients` | CRUD (name 1–100 — 409 on a used name, `baseUnit: gram\|ml\|each`, `costPerBaseUnit` minor units ≥0 default 0, `supplierId?` — 404 when the supplier is not in this workspace); **base-unit change rejected 409 once any stock movement exists** (disable the field with a hint); no-change PATCH returns the row without an audit row; delete is hard when nothing references it, otherwise the server archives it (`isActive=false`) — no 409, the response's `isActive` tells which happened | `getIngredients`, `createIngredient`, `updateIngredient`, `deleteIngredient` |
| `inventory/unit-conversions` | List/create/delete explicit directional conversions (`fromUnit`→`toUnit`, `factor > 0`, units ≤50 chars; no inverse implied — declare both directions; 409 dup pair, 400 self-conversion). **Create/delete permission is `inventory:ingredient:update`** (ingredient-domain config; no events, audit rows only). "Seed system units" button = **bodyless** POST (idempotent bulk of the curated families: weight→gram, volume→ml, grouping→each; already-declared pairs are skipped, customized factors survive) → `{ added, skipped, total }` | `getConversions`, `createConversion`, `addSystemUnitConversion`, `deleteConversion` |
| `inventory/stock` | On-hand projection read — one flat array, each row = ingredient (`isActive` incl. archived, their stock is real) + `onHand`, `parQuantity?`, `reorderThreshold?`; **no ledger read exists — there is no drill-in to movements**, movement types are shown as a static legend only. Toggle **below-par only** (`?belowPar=true`, string query param; no par row → never matches). Par/reorder values come embedded here (also editable on `par-levels`) | `getStock` |
| `inventory/waste-adjustments` | Waste (`quantity > 0`, unit, reason 1–255 mandatory) and manual adjustment (**signed** quantity, reason mandatory) modals; both map 404 (foreign ingredient) and 409 (missing conversion for the unit pair → show the conversion hint) | `recordWaste` (`inventory:waste:record`), `recordAdjustment` (`inventory:adjust:create`) |
| `inventory/suppliers` | Create (`{ name, email?, phone?, notes? }`, 409 used name) / update incl. `isActive`; **no delete — deactivate** (purchase orders keep addressing them) | `getSuppliers`, `createSupplier`, `updateSupplier` |
| `inventory/purchase-orders` | List (newest first, supplierName; lines only on detail); create wizard (supplier, `expectedAt?`, reference ≤100, lines: ingredient, quantity, unit, unitCost — **per-line cost is minor units of the line's unit**; line units must convert to the base unit, 409 dup ingredient / missing conversion); **status machine** `draft → sent → received → closed`, cancel from draft/sent (never received/closed); re-send/re-close/re-cancel are no-ops; **receive** dialog (`{ lines: [{ lineId, quantity }] }` = the *additional* amount now, additive partial while sent/received, over-receive allowed, first receive stamps `receivedAt`) | `getPurchaseOrders`, `createPurchaseOrder`, `getPurchaseOrder`, `sendPurchaseOrder`, `receivePurchaseOrder`, `closePurchaseOrder`, `cancelPurchaseOrder` |
| `inventory/recipes` | Versioned BOMs per menu item (+ optional `variantId`, null = all variants): `yieldQty` portions/batch, lines with `quantity`, `unit` (must convert), `wastePercent 0–100`; each line snapshots the ingredient's cost at creation. `getRecipes` **without** `?menuItemId=` = current versions only, item-name ordered; **with** `?menuItemId=` = every version of that item's scopes, newest first (`?variantId=` narrows). `getRecipe?version=N` = the history read. **PATCH inserts the next version** of the addressed scope (omitted fields clone the addressed version — clone-addressed-version semantics); old rows stay for historical COGS | `getRecipes`, `createRecipe`, `getRecipe`, `updateRecipe` |
| `inventory/modifier-links` | Per-modifier depletion set editor: full-list replace via **`PUT /inventory/modifiers/{modifierId}/ingredients`** (`{ links: [{ ingredientId, quantity, unit }] }` — empty list clears; ingredient ≤ once, unit must convert). Permission `inventory:recipe:update` (BOM management) | `replaceModifierLinks` |
| `inventory/par-levels` | Par + reorder threshold editor — **full-state PUT** `{ levels: [{ ingredientId, parQuantity, reorderThreshold }] }` (absent rows deleted; warn on removals; `reorderThreshold` drives the below-par report, `parQuantity` is the restock target). Permission `inventory:ingredient:update` | `getParLevels`, `replaceParLevels` |
| `inventory/counts` | List (newest first); **start count** — bodyless POST, one open per workspace (409 while one is open; the sheet lives client-side until completion); complete → `{ lines: [{ ingredientId, quantity ≥0, unit }] }` → server computes per-line `theoretical` + `variance` (counted − theoretical, base units) and appends `count_adjustment` movements (zero-variance lines included); show the variance report on completion | `getStockCounts` (`inventory:read`), `createStockCount` (`inventory:count:create`), `completeStockCount` (`inventory:count:update`) |

Ledger types: `receipt | depletion | waste | count_adjustment | manual_adjustment`
(sources: `purchase_order | stock_count | order`). Depletion happens server-side from
order fire events — the UI only displays projections. All inventory list reads are
permission-gated with `inventory:read`; the workspace permission catalog in
`workspaces/services/permission-service.ts` already carries every `inventory:*` string
the engine grants.

---

### 3.10 Workspace Settings (workspace-scoped section)

**Route group:** `[organizationSlug]/[workspaceSlug]/settings/…`

| Sub-page | Functionality | Endpoints |
| --- | --- | --- |
| `settings/general` | Workspace name/description + **money-time**: `currency` (3-letter ISO), `timezone` (IANA — searchable select), `businessDayBoundary` (`HH:MM`) via `updateWorkspace` | `getWorkspaceById`, `updateWorkspace` |
| `settings/members` | List joined rows (user/org/addedBy); **add existing org member** (`userId`, role default member; 409 already member); role change admin↔member (can't change own); remove; **leave workspace** (`members/me` — sole explicit admin can't leave, 403) | `getWorkspaceMembers`, `addWorkspaceMember`, `updateWorkspaceMemberRole`, `removeWorkspaceMember`, `leaveWorkspace` |
| `settings/permissions` | **Reference page** from `getPermissions` — who can do what per level/role (org: owner/admin/member; workspace: admin/member); used to explain disabled buttons elsewhere (link from tooltips) | `getPermissions` |
| `settings/webhooks` | Admin-only (`webhook:manage`): list (no secret shown); create (`url`, `eventTypes` filter — multi-select from the event-type registry below, empty = all; **secret shown exactly once** with copy warning); update/activate; delete (hard, cascades deliveries); **deliveries** drawer (keyset `before` cursor, status `pending\|delivered\|dead_letter`) + **redeliver** | `listWebhooks`, `createWebhook`, `updateWebhook`, `deleteWebhook`, `listWebhookDeliveries`, `redeliverWebhookDelivery` |
| `settings/activity` | Audit feed: keyset pagination (`before` = last id), newest first, filters `entityType`/`entityId`; org-level rows never appear here | `getActivity` |

**Webhook event-type registry** (for the filter multi-select — ship as a static typed
constant in `src/lib` mirroring `engine/src/events/eventTypes.ts`, 60+ types):
`catalog.*` (category/tax_class/station/item/item_variant/modifier_group/modifier/availability_window),
`inventory.*` (ingredient/movement/recipe/modifier_ingredient/supplier/purchase_order/stock_count),
`floor.*` (section/table/reservation), `order.*` (created/placed/items/courses/discounts/checks),
`kitchen.ticket.*`.

---

### 3.11 Account (session-scoped)

**Route group:** `[lang]/(panel)/account/…` (accessible from any org, uses `/users/*` + `/auth/*`)

| Sub-page | Functionality | Endpoints |
| --- | --- | --- |
| `account/profile` | Edit firstName/lastName/username (3–30, 409 taken), image upload ≤2 MB (`updateUserImage`); email not mutable here — display only | `getUserInfo`, `updateUserInfo`, `updateUserImage` |
| `account/security` | Change password (currentPassword required, `revokeOtherSessions` checkbox) | `changePassword` |
| `account/sessions` | Active sessions list (`isCurrent` badge, ip/ua/dates); revoke one (revoking current signs out) | `listSessions`, `revokeSession` |
| `account/invitations` | Invitee inbox across all orgs (joined with org + inviter), `status` filter (pending/accepted/declined/expired/revoked — lazy expiry); **accept** (creates org membership) / **decline** from the row | `getMyInvitations`, `acceptInvite`, `declineInvite` |

Existing settings dialog (appearance/language/shortcuts/devices) stays as-is.

### 3.12 Organization extras (org header-scoped)

Extends the existing `organizations` pages:

- **Org invitations management** (`getOrganizationInvitations` with `status` filter,
  `sendInvite`, `revokeInvite`) — likely integrated into the existing members tab.
- **Direct staff account creation** (`createOrganizationUser` — creates a full user with
  initial password + org membership, optional `workspaceId`) — owner/admin only,
  complementing email invitations.
- Org member role update / removal already exist; wire the 409 last-owner guards into
  the existing lists (disable actions that would demote/remove the final owner).

---

## 4. Sidebar information architecture (proposed)

```
Workspace switcher
├─ Dining View            /{org}/{ws}/dining-view
├─ Tables Rack            /{org}/{ws}/tables-rack
├─ Reservations           /{org}/{ws}/reservations
├─ New Order              /{org}/{ws}/new-order
├─ Orders                 /{org}/{ws}/orders
├─ Kitchen                /{org}/{ws}/kitchen
├─ Menu                   /{org}/{ws}/menu            (sub: items, categories, modifier groups, settings)
├─ Inventory              /{org}/{ws}/inventory       (sub: ingredients, stock, purchase orders, recipes, counts, suppliers, settings)
└─ Settings               /{org}/{ws}/settings        (sub: general, members, webhooks, activity, permissions)
Account (user menu)       profile · security · sessions · invitations
Public                    /[lang]/status/[token]      (not in nav — shared links/QR)
```

Reuse the existing nav icons (`OrdersBoard`, `KitchenBoard`, `ReceptionIcon`,
`ReservationIcon`, `DishIcon`, `DinningTableIcon`, `DinnerIcon`) — extend
`nav-items.ts` / `get-nav-icon.tsx` and the `sidebar.main` dictionary namespace.

**Permission-aware nav:** read grants from `PermissionsProvider` (seeded by
`GET /permissions` + membership roles); hide items the active workspace role cannot
use (e.g. webhooks/activity admin-only pages stay visible for read-permitted roles
per engine grants: webhooks = admin only, activity/event read = every role).

---

## 5. Build order (phases)

Dependency-driven: POS needs menu; orders need floor seats; kitchen needs orders.

| Phase | Deliverables | Why this order |
| --- | --- | --- |
| **1 — Catalog back office** ✅ | Menu management pages (§3.8) + `getPosMenu` consumers | Nothing operational works without catalog data |
| **2 — Floor** ✅ | Dining view, tables rack, reservations (§3.1–3.3) | Orders require seated tables; reservations independent |
| **3 — Orders** ❌ | POS (§3.4) + orders list/detail (§3.5) + public status (§3.7) | Core revenue flow |
| **4 — Kitchen** ❌ | KDS (§3.6) + station management polish | Consumes fired courses from Phase 3 |
| **5 — Inventory** ⏳ in progress | All inventory pages (§3.9) — built: `ingredients`, `recipes`, `purchase-orders`, `unit-conversions`, `stock`, `suppliers`, `waste-adjustments`, `par-levels`; remaining: `modifier-links`, `counts` | Depletion already wired engine-side; standalone read/write domain (engine Phase 2 — built) |
| **6 — Workspace settings depth** ❌ | Workspace general/members/webhooks/activity/permissions (§3.10) + org extras (§3.12) | Admin surface; webhooks benefit from live ops knowledge |
| **7 — Account** ❌ | Profile/security/sessions/invitations inbox (§3.11) | Independent; slot in whenever |
| **8 — Dashboard** ❌ | Workspace home (§3.0) | Aggregates everything; do last |

These are **UI build-order phases, not the engine's** — for the mapping see the
cross-reference table under §2. Within every phase, per feature: zod schemas
co-located in the route group (`schemas/`), services in `services/`, dictionaries
as a new namespace under `src/internalization/dictionaries/<feature>/`, RTL-safe
utilities, tokens only, and the verification gate (`lint` → `tsc --noEmit` →
`test:run`).

---

## 6. Cross-cutting work (new infrastructure)

1. **Money formatting util** — `formatMinorUnits(amount, currency, minorUnits)` for
   all price displays (workspace `minorUnits` from workspace / POS-menu responses).
   ✅ Built in `src/lib/format-money.ts` (adds `parseMinorUnits` for form input →
   minor units and `minorUnitsToInputString` for the reverse).
2. **Basis-points formatting** — tax rates and percent discounts (825 → 8.25%).
3. **Fetch-based SSE client** — singleton hook `useWorkspaceEvents(onEvent)` with
   fetch + `ReadableStream` parsing (cookies + tenant headers), `Last-Event-ID`
   resume, keep-alive tolerance; wire into react-query invalidation by event-type map.
4. **Optimistic-concurrency helper** — wrapper that attaches `version` to order
   mutations and maps 409 → "refresh & retry" UX.
5. **Idempotency-Key helper** — generate per logical mutation batch (POS submissions).
6. **Keyset pagination hook** — `before`-cursor infinite scroll for activity feed
   and webhook deliveries.
7. **Event-type registry** — typed constant for webhook filters (mirror of engine registry).
8. **State-machine badges & guards** — shared enums/maps (table, reservation, order,
   check, line item, PO, count, ticket, invitation statuses) with Jalali-safe date labels.
9. **Permission gate component** — `<Can permission="order:item:comp">` reading
   `PermissionsProvider`; also drives disabled-state tooltips.
10. **Static asset URLs** — already have `getStaticAssetUrl`; use for item/user images.

---

## 7. Explicitly out of scope (engine not built yet)

Do **not** build pages for these — re-check the engine's `docs/plan.md` before adding:

- **Payments & billing** (tender, split/partial payments, refunds, cash drawer, EOD close)
  — `completed` order status and `bill_requested` table state arrive with engine Phase 6.
- **Staff & labor** (shifts, clock in/out, schedules, tips) — Phase 7.
- **Reporting** (sales, COGS, labor %, menu engineering, waste/variance, turn times) — Phase 8;
  derived projections of the event stream.
- Webhook secret rotation, email verification flows, per-location price overrides,
  offline sync, printer/terminal/delivery-aggregator integrations.
- Per-seat check roll-ups (current split is item/line-based).

---

## 8. Page → endpoint traceability matrix

| Page | Primary reads | Mutations |
| --- | --- | --- |
| Dining View | `getFloorGrid` | `seatTable`, `mergeTables`, `splitTable`, `transitionTableState`, `saveLayout` |
| Tables Rack | `getTables`, `getSections` | table/section CRUD |
| Reservations | `getReservations`, `getReservation` | `createReservation`, `updateReservation`, `deleteReservation`, `seatReservation` |
| POS | `getPosMenu`, `getOrder` | `createOrder`, `placeOrder`, `cancelOrder`, `addItems`, `editItem`, `removeItem`, `voidItem`, `compItem`, `createCourse`, `fireCourse`, `addDiscount`, `createCheck`, `splitCheck`, `mergeCheck`, `transferItem`, `updateOrderCustomer`, `updateOrderNotes` |
| Orders List | `listOrders`, `getOrder` | same mutation set as POS |
| Kitchen | `getTickets`, `getStations` | `startTicket`, `bumpTicket`, `recallTicket`, `startItem`, `bumpItem`, `rerouteItem` |
| Public Status | `getOrderStatus` (no auth) | — |
| Menu: categories | `getCategories` | create/update/archive/reorder |
| Menu: items | `getMenuItems`, `getMenuItemById` | create/update/archive/image/86/restock |
| Menu: item editor | variants, modifier-group attachments, availability | variant CRUD, attach/detach, window create/delete, 86 |
| Menu: modifier groups | `getModifierGroups`, group modifiers, children | group/modifier CRUD, attach/detach child |
| Menu: settings | `getTaxClasses`, `getStations` | tax class CRUD, station CRUD |
| Inventory: ingredients | `getIngredients` | create/update/delete (delete → archive when referenced, `isActive` in the response) |
| Inventory: conversions | `getConversions` | `createConversion`, `deleteConversion` (perm `inventory:ingredient:update`), `addSystemUnitConversion` (bodyless, idempotent) |
| Inventory: stock | `getStock` (`?belowPar=true`, par embedded per row; no ledger read) | — (ledger is server-fed: depletion/waste/adjustments write movements) |
| Inventory: waste/adjustments | — | `recordWaste`, `recordAdjustment` |
| Inventory: suppliers | `getSuppliers` | create/update (deactivate via `isActive`) |
| Inventory: POs | `getPurchaseOrders`, `getPurchaseOrder` | create/send/receive/close/cancel |
| Inventory: recipes | `getRecipes` (`?menuItemId=` history), `getRecipe` (`?version=N`) | `createRecipe`, `updateRecipe` (inserts next version) |
| Inventory: modifier links | — | `replaceModifierLinks` (`PUT /inventory/modifiers/{modifierId}/ingredients`, full-list replace) |
| Inventory: par levels | `getParLevels` | `replaceParLevels` (full-state PUT) |
| Inventory: counts | `getStockCounts` | `createStockCount` (bodyless, one open per ws), `completeStockCount` (variance report) |
| WS Settings: general | `getWorkspaceById` | `updateWorkspace` |
| WS Settings: members | `getWorkspaceMembers` | add/role/remove/leave |
| WS Settings: permissions | `getPermissions` | — |
| WS Settings: webhooks | `listWebhooks`, `listWebhookDeliveries` | create/update/delete, redeliver |
| WS Settings: activity | `getActivity` (keyset) | — |
| Account: profile | `getUserInfo` | `updateUserInfo`, `updateUserImage` |
| Account: security | — | `changePassword` |
| Account: sessions | `listSessions` | `revokeSession` |
| Account: invitations | `getMyInvitations` | `acceptInvite`, `declineInvite` |
| Org: invitations | `getOrganizationInvitations` | `sendInvite`, `revokeInvite` |
| Org: staff accounts | — | `createOrganizationUser` |
| Dashboard | orders, floor grid, reservations, stock, POs, tickets | quick actions above |
