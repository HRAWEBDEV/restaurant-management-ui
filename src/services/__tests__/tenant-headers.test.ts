import { describe, expect, test } from 'vitest'
import {
  ORGANIZATION_ID_HEADER,
  WORKSPACE_ID_HEADER,
  getActiveTenant,
  resetActiveTenant,
  setActiveTenant,
} from '../tenant-headers'

describe('tenant-headers', () => {
  test('exports the engine tenant header names', () => {
    expect(ORGANIZATION_ID_HEADER).toBe('x-organization-id')
    expect(WORKSPACE_ID_HEADER).toBe('x-workspace-id')
  })

  test('starts with no active tenant', () => {
    expect(getActiveTenant()).toEqual({ organizationId: null, workspaceId: null })
  })

  test('stores the tenant set by the caller', () => {
    setActiveTenant({ organizationId: 'org-1', workspaceId: 'ws-1' })

    expect(getActiveTenant()).toEqual({ organizationId: 'org-1', workspaceId: 'ws-1' })
  })

  test('stores a partial tenant with a null workspace', () => {
    setActiveTenant({ organizationId: 'org-1', workspaceId: null })

    expect(getActiveTenant()).toEqual({ organizationId: 'org-1', workspaceId: null })
  })

  test('reset clears the tenant back to no tenant', () => {
    setActiveTenant({ organizationId: 'org-1', workspaceId: 'ws-1' })
    resetActiveTenant()

    expect(getActiveTenant()).toEqual({ organizationId: null, workspaceId: null })
  })
})
