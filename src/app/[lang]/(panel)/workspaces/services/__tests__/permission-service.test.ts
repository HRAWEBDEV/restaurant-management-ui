import { expect, test, vi } from "vitest";
import type { AxiosResponse } from "axios";

const { api } = vi.hoisted(() => ({
  api: { get: vi.fn(), patch: vi.fn(), post: vi.fn(), delete: vi.fn() },
}));

vi.mock("@/utils/axios", () => ({ api }));

import {
  PERMISSIONS_PATH,
  getPermissions,
  getPermissionsErrorStatus,
  getRoleGrants,
  hasRolePermission,
  type GetPermissionsResponse,
} from "../permission-service";

function axiosErrorWithStatus(status: number): Error {
  return Object.assign(new Error(`Request failed with status code ${status}`), {
    isAxiosError: true,
    response: { status },
  });
}

const permissionsResponse: GetPermissionsResponse = {
  levels: {
    organization: {
      roles: {
        owner: [
          "organization:read",
          "organization:update",
          "organization:delete",
          "organization:member:read",
          "organization:member:invite",
          "organization:member:update",
          "organization:member:remove",
          "organization:invitation:read",
          "organization:invitation:revoke",
          "organization:user:create",
          "workspace:create",
          "workspace:read",
          "workspace:update",
          "workspace:delete",
          "workspace:member:manage",
          "billing:read",
          "billing:manage",
        ],
        admin: ["organization:user:create"],
        member: [],
      },
    },
    workspace: {
      roles: {
        admin: [
          "workspace:read",
          "workspace:update",
          "workspace:delete",
          "workspace:member:read",
          "workspace:member:add",
          "workspace:member:update",
          "workspace:member:remove",
          "workspace:setting:read",
          "workspace:setting:update",
          "catalog:read",
          "catalog:category:create",
          "catalog:category:update",
          "catalog:category:delete",
          "catalog:item:create",
          "catalog:item:update",
          "catalog:item:delete",
          "catalog:modifier:create",
          "catalog:modifier:update",
          "catalog:modifier:delete",
          "catalog:tax:create",
          "catalog:tax:update",
          "catalog:tax:delete",
          "catalog:availability:create",
          "catalog:availability:update",
          "catalog:availability:delete",
          "catalog:price:update",
          "catalog:station:create",
          "catalog:station:update",
          "catalog:station:delete",
          "inventory:read",
          "inventory:ingredient:create",
          "inventory:ingredient:update",
          "inventory:ingredient:delete",
          "inventory:recipe:create",
          "inventory:recipe:update",
          "inventory:recipe:delete",
          "inventory:supplier:create",
          "inventory:supplier:update",
          "inventory:supplier:delete",
          "inventory:purchase:create",
          "inventory:purchase:update",
          "inventory:purchase:delete",
          "inventory:count:create",
          "inventory:count:update",
          "inventory:waste:record",
          "inventory:adjust:create",
          "floor:read",
          "floor:section:create",
          "floor:section:update",
          "floor:section:delete",
          "floor:section:restore",
          "floor:table:create",
          "floor:table:update",
          "floor:table:delete",
          "floor:table:restore",
          "floor:table:merge",
          "floor:table:split",
          "floor:reservation:create",
          "floor:reservation:update",
          "floor:reservation:delete",
          "order:read",
          "order:create",
          "order:edit",
          "order:cancel",
          "order:item:add",
          "order:item:void",
          "order:item:comp",
          "order:discount:apply",
          "order:check:create",
          "order:check:update",
          "order:check:delete",
          "kitchen:read",
          "kitchen:ticket:bump",
          "kitchen:ticket:recall",
          "kitchen:ticket:reroute",
          "kitchen:station:create",
          "kitchen:station:update",
          "kitchen:station:delete",
          "payment:read",
          "payment:capture",
          "payment:refund",
          "payment:void",
          "payment:drawer:open",
          "payment:drawer:close",
          "payment:drawer:count",
          "payment:eod:close",
          "staff:read",
          "staff:manage",
          "labor:clock",
          "labor:schedule:create",
          "labor:schedule:update",
          "labor:schedule:delete",
          "labor:tips:manage",
          "report:read",
          "activity:read",
          "event:read",
          "webhook:manage",
        ],
        member: [],
      },
    },
  },
};

test("gets the engine permissions endpoint and returns the parsed response", async () => {
  api.get.mockResolvedValueOnce({ data: permissionsResponse } as AxiosResponse);

  const result = await getPermissions();

  expect(api.get).toHaveBeenCalledWith(PERMISSIONS_PATH);
  expect(result).toEqual(permissionsResponse);
});

test("rejects when the permissions response does not match the engine schema", async () => {
  api.get.mockResolvedValueOnce({ data: { levels: {} } });

  await expect(getPermissions()).rejects.toThrow();
});

test("rejects when an organization role key is unknown", async () => {
  api.get.mockResolvedValueOnce({
    data: {
      levels: {
        organization: {
          roles: {
            ...permissionsResponse.levels.organization.roles,
            superuser: [],
          },
        },
        workspace: permissionsResponse.levels.workspace,
      },
    },
  } as AxiosResponse);

  await expect(getPermissions()).rejects.toThrow();
});

test("propagates the request errors", async () => {
  api.get.mockRejectedValueOnce(new Error("network error"));

  await expect(getPermissions()).rejects.toThrow("network error");
});

test("maps the not-signed-in error status", () => {
  expect(getPermissionsErrorStatus(axiosErrorWithStatus(401))).toBe(401);
  expect(getPermissionsErrorStatus(axiosErrorWithStatus(403))).toBeNull();
  expect(getPermissionsErrorStatus(new Error("not axios"))).toBeNull();
});

test("getRoleGrants returns the role grants per level", () => {
  const { levels } = permissionsResponse;

  expect(getRoleGrants(levels, "organization", "owner")).toContain(
    "organization:read"
  );
  expect(getRoleGrants(levels, "organization", "member")).toEqual([]);
  expect(getRoleGrants(levels, "workspace", "admin")).toContain(
    "catalog:read"
  );
  expect(getRoleGrants(levels, "workspace", "member")).toEqual([]);
});

test("getRoleGrants returns an empty array for a role the level does not have", () => {
  expect(
    getRoleGrants(permissionsResponse.levels, "workspace", "owner")
  ).toEqual([]);
});

test("hasRolePermission checks the permission against the role grants", () => {
  const { levels } = permissionsResponse;

  expect(
    hasRolePermission(levels, "organization", "workspace:create", "owner")
  ).toBe(true);
  expect(
    hasRolePermission(levels, "organization", "organization:read", "admin")
  ).toBe(false);
  expect(hasRolePermission(levels, "workspace", "order:create", "admin")).toBe(
    true
  );
  expect(hasRolePermission(levels, "workspace", "order:create", "member")).toBe(
    false
  );
  expect(
    hasRolePermission(levels, "workspace", "order:create", "owner")
  ).toBe(false);
});
