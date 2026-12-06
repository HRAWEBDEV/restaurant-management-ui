# Plan: Attach tenant credential headers to axios automatically

Goal: attach `x-organization-id` / `x-workspace-id` to API requests without per-call headers.

## Context (from research)

- `api` in `src/utils/axios.ts:33` has only timing + error-log interceptors; no header injection today.
- Tenant headers are set manually in exactly one place: `src/app/[lang]/(panel)/user/services/invitation-service.ts` (only `x-organization-id`, per-call `headers`), lines ~11, 212, 246, 281. `x-workspace-id` is never sent yet (no catalog/tax services exist in UI).
- Active org/workspace: source of truth is the **URL slugs** derived in `ActiveWorkspaceProvider.tsx` (`activeOrganization` lines 72-75, `activeWorkspace` lines 78-83); localStorage (`local-active-workspace-manager.ts`) only stores full objects for default restore.
- Engine contract (`restaurant-management-engine/src/v1/api/index.ts`): auth routes need no tenant headers; `organizationInvitations`/`organizationUsers` need `x-organization-id` only; `catalog`/`tax` (after `workspaceRoleMiddleware`) need both.
- Interceptors run outside React → cannot use `useActiveWorkspace()`; need a plain module holder synced from the provider.

## Decisions (confirmed by user)

1. **Module holder synced by provider** (not localStorage reads in the interceptor).
2. **Refactor invitation-service** to rely on the interceptor; remove its manual header.

## Implementation steps

### 1. `src/services/tenant-headers.ts` (new, plain TS module)

- `type ActiveTenant = { organizationId: string | null; workspaceId: string | null }`
- Module state `activeTenant` (defaults `{ null, null }`, SSR-safe — no window needed).
- Exports (values): `setActiveTenant(tenant)`, `getActiveTenant()`, `resetActiveTenant()`, plus header-name constants `ORGANIZATION_ID_HEADER = "x-organization-id"`, `WORKSPACE_ID_HEADER = "x-workspace-id"`.
- Exports (type): `ActiveTenant` via dedicated `export type { ... }`.

### 2. Request interceptor in `src/utils/axios.ts`

- Import `getActiveTenant` and header constants from `src/services/tenant-headers.ts` (check import-cycle safety: axios.ts is imported by services; tenant-headers.ts imports nothing from axios — fine).
- Extend the existing `InternalAxiosRequestConfig` module augmentation (`axios.ts:4-10`):
  `metadata?: { startTime?: number; skipTenantHeaders?: boolean }`
- Inside the existing request interceptor (`axios.ts:39-42`), before returning config:
  - If `config.metadata?.skipTenantHeaders` → do not inject.
  - Read `getActiveTenant()`.
  - If `organizationId` set AND `config.headers['x-organization-id']` not already set → set it (already-set headers always win, preserves manual overrides).
  - If `workspaceId` set AND `config.headers['x-workspace-id']` not already set → set it. Workspace null → only org header (org-scoped routes like organization invitations need just `x-organization-id`).
- Attaching workspace header to org-scoped-only routes is harmless (Hono ignores it where the workspace middleware isn't mounted).

### 3. Sync from `ActiveWorkspaceProvider.tsx`

- In `src/app/[lang]/(panel)/services/ActiveWorkspaceProvider.tsx`, add a `useEffect` keyed on `activeOrganization?.id` / `activeWorkspace?.id`:
  `setActiveTenant({ organizationId: activeOrganization?.id ?? null, workspaceId: activeWorkspace?.id ?? null })`.
- Effect: headers exist only while inside `(panel)`; auth requests (before panel) are naturally untouched because holder stays `{ null, null }`.

### 4. Refactor `invitation-service.ts`

- Remove `ORGANIZATION_ID_HEADER` constant (line 11) and the per-call `headers: { [ORGANIZATION_ID_HEADER]: organizationId }` from `getOrganizationInvitations` (line 212), `sendInvite` (line 246), `revokeInvite` (line 281).
- Keep `organizationId` as function params (still needed for URL paths).
- Update `__tests__/invitation-service.test.ts`: drop header assertions; keep URL assertions.

### 5. Tests

- Extend `src/utils/__tests__/axios.test.ts` (existing stubbed-adapter pattern):
  - Injects both headers when tenant set.
  - Injects only org header when workspace null.
  - No headers when tenant unset.
  - Does NOT overwrite headers explicitly passed by caller.
  - Skips injection when `metadata.skipTenantHeaders` is true.
- New `src/services/__tests__/tenant-headers.test.ts`: set/get/reset behavior.
- Provider-sync test in `src/app/[lang]/(panel)/services/__tests__/` (extend layout/provider tests if a suitable harness exists) — render provider with mocked org/workspace contexts, assert `getActiveTenant()` updated.

### 6. Verification (hard gate)

1. `npm run lint`
2. `npx tsc --noEmit`
3. `npm run test:run`

## Notes

- AGENTS.md conventions: types exported separately; tests in `__tests__/` dirs; providers pattern not affected here (tenant-headers is a plain module, not a context).
- Doc sync: if this makes any README/AGENTS claim stale, update in the same change set (axios section: mention automatic tenant headers).
