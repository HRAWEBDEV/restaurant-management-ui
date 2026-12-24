import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, test, vi } from "vitest";
import { cleanup, render, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";

import { getActiveTenant, resetActiveTenant } from "@/services/tenant-headers";

import { ActiveTenantSync } from "../ActiveTenantSync";
import { ORGANIZATIONS_PATH } from "../../organizations/services/organization-service";
import { WORKSPACES_PATH } from "../../workspaces/services/workspace-service";
import { USER_INFO_PATH } from "../../user/services/user-service";

const organizationA = "0b14d782-51e7-4a0e-9e0a-2a2f6b6f1f01";
const workspaceA = "8f3c1a4e-6b7d-4c2a-9e1f-0d5b7a3c2e01";
const organizationB = "1c25e893-62f8-5b1f-af1b-3b3f7c7f2f12";
const workspaceB = "9a4d2b5f-7c8e-4d3b-a0f2-1e6c8b4d3f02";

const tenantsFetched: Array<{
  organizationId: string | null;
  workspaceId: string | null;
}> = [];

function TenantProbe() {
  useQuery({
    queryKey: ["probe"],
    queryFn: () => {
      tenantsFetched.push({ ...getActiveTenant() });
      return "data";
    },
  });

  return null;
}

type RenderSyncOptions = {
  organizationId: string | null;
  workspaceId: string | null;
  withProbe?: boolean;
};

function renderSync({
  organizationId,
  workspaceId,
  withProbe = false,
}: RenderSyncOptions) {
  const queryClient = new QueryClient();

  const view = render(
    <QueryClientProvider client={queryClient}>
      <ActiveTenantSync
        organizationId={organizationId}
        workspaceId={workspaceId}
      />
      {withProbe ? <TenantProbe /> : null}
    </QueryClientProvider>,
  );

  return { queryClient, ...view };
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  resetActiveTenant();
  tenantsFetched.length = 0;
});

describe("ActiveTenantSync", () => {
  test("syncs the active tenant ids to the tenant holder on mount", () => {
    const { queryClient } = renderSync({
      organizationId: organizationA,
      workspaceId: workspaceA,
    });

    expect(getActiveTenant()).toEqual({
      organizationId: organizationA,
      workspaceId: workspaceA,
    });
    expect(queryClient.getQueryCache().getAll()).toHaveLength(0);
  });

  test("keeps cached queries when mounting for the first time", () => {
    const { queryClient } = renderSync({
      organizationId: organizationA,
      workspaceId: workspaceA,
    });

    queryClient.setQueryData(["cached"], { value: 1 });

    expect(queryClient.getQueryData(["cached"])).toEqual({ value: 1 });
  });

  test("keeps cached queries when re-rendering with the same tenant", () => {
    const first = renderSync({
      organizationId: organizationA,
      workspaceId: workspaceA,
    });
    first.queryClient.setQueryData(["cached"], { value: 1 });

    first.rerender(
      <QueryClientProvider client={first.queryClient}>
        <ActiveTenantSync
          organizationId={organizationA}
          workspaceId={workspaceA}
        />
      </QueryClientProvider>,
    );

    expect(first.queryClient.getQueryData(["cached"])).toEqual({ value: 1 });
  });

  test("removes every cached query when the active workspace changes", () => {
    const first = renderSync({
      organizationId: organizationA,
      workspaceId: workspaceA,
    });
    first.queryClient.setQueryData(["cached"], { value: 1 });

    first.rerender(
      <QueryClientProvider client={first.queryClient}>
        <ActiveTenantSync
          organizationId={organizationA}
          workspaceId={workspaceB}
        />
      </QueryClientProvider>,
    );

    expect(first.queryClient.getQueryData(["cached"])).toBeUndefined();
    expect(first.queryClient.getQueryCache().getAll()).toHaveLength(0);
  });

  test("removes every cached query when the active organization changes", () => {
    const first = renderSync({
      organizationId: organizationA,
      workspaceId: workspaceA,
    });
    first.queryClient.setQueryData(["cached"], { value: 1 });

    first.rerender(
      <QueryClientProvider client={first.queryClient}>
        <ActiveTenantSync
          organizationId={organizationB}
          workspaceId={workspaceB}
        />
      </QueryClientProvider>,
    );

    expect(first.queryClient.getQueryData(["cached"])).toBeUndefined();
    expect(first.queryClient.getQueryCache().getAll()).toHaveLength(0);
  });

  test("keeps the identity queries when the active tenant changes", () => {
    const first = renderSync({
      organizationId: organizationA,
      workspaceId: workspaceA,
    });
    first.queryClient.setQueryData([USER_INFO_PATH], { user: null });
    first.queryClient.setQueryData([ORGANIZATIONS_PATH], { organizations: [] });
    first.queryClient.setQueryData([WORKSPACES_PATH], { workspaces: [] });

    first.rerender(
      <QueryClientProvider client={first.queryClient}>
        <ActiveTenantSync
          organizationId={organizationB}
          workspaceId={workspaceB}
        />
      </QueryClientProvider>,
    );

    expect(first.queryClient.getQueryData([USER_INFO_PATH])).toEqual({
      user: null,
    });
    expect(first.queryClient.getQueryData([ORGANIZATIONS_PATH])).toEqual({
      organizations: [],
    });
    expect(first.queryClient.getQueryData([WORKSPACES_PATH])).toEqual({
      workspaces: [],
    });
  });

  test("removes tenant-scoped queries that share the identity query roots", () => {
    const first = renderSync({
      organizationId: organizationA,
      workspaceId: workspaceA,
    });
    first.queryClient.setQueryData(
      [WORKSPACES_PATH, workspaceA, "members"],
      { members: [] },
    );
    first.queryClient.setQueryData(
      [ORGANIZATIONS_PATH, organizationA, "members"],
      { members: [] },
    );
    first.queryClient.setQueryData(
      [WORKSPACES_PATH, workspaceA, "role"],
      "owner",
    );

    first.rerender(
      <QueryClientProvider client={first.queryClient}>
        <ActiveTenantSync
          organizationId={organizationB}
          workspaceId={workspaceB}
        />
      </QueryClientProvider>,
    );

    expect(
      first.queryClient.getQueryData([WORKSPACES_PATH, workspaceA, "members"]),
    ).toBeUndefined();
    expect(
      first.queryClient.getQueryData([
        ORGANIZATIONS_PATH,
        organizationA,
        "members",
      ]),
    ).toBeUndefined();
    expect(
      first.queryClient.getQueryData([WORKSPACES_PATH, workspaceA, "role"]),
    ).toBeUndefined();
  });

  test("removes every cached query when the active tenant is cleared", () => {
    const first = renderSync({
      organizationId: organizationA,
      workspaceId: workspaceA,
    });
    first.queryClient.setQueryData(["cached"], { value: 1 });

    first.rerender(
      <QueryClientProvider client={first.queryClient}>
        <ActiveTenantSync organizationId={null} workspaceId={null} />
      </QueryClientProvider>,
    );

    expect(first.queryClient.getQueryData(["cached"])).toBeUndefined();
    expect(first.queryClient.getQueryCache().getAll()).toHaveLength(0);
  });

  test("observers refetch with the new tenant already synced", async () => {
    const first = renderSync({
      organizationId: organizationA,
      workspaceId: workspaceA,
      withProbe: true,
    });

    await waitFor(() => expect(tenantsFetched).toHaveLength(1));
    expect(tenantsFetched[0]).toEqual({
      organizationId: organizationA,
      workspaceId: workspaceA,
    });

    first.rerender(
      <QueryClientProvider client={first.queryClient}>
        <ActiveTenantSync
          organizationId={organizationB}
          workspaceId={workspaceB}
        />
        <TenantProbe />
      </QueryClientProvider>,
    );

    await waitFor(() => expect(tenantsFetched).toHaveLength(2));
    expect(tenantsFetched[1]).toEqual({
      organizationId: organizationB,
      workspaceId: workspaceB,
    });
  });
});
