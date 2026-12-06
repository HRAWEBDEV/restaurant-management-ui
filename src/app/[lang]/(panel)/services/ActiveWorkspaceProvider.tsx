"use client";

import { useCallback, useMemo, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";

import { useLocale } from "@/internalization/locale-context";

import { useOrganizations } from "../organizations/services/organization-context";
import { useWorkspaces } from "../workspaces/services/workspace-context";
import {
  setActiveOrganization,
  setActiveWorkspace,
} from "../utils/local-active-workspace-manager";
import { parseActiveSlugs } from "../utils/parse-active-slugs";

import {
  ActiveWorkspaceContext,
  type ActiveWorkspaceContextValue,
  type ActiveWorkspaceFallback,
} from "./active-workspace-context";
import { ActiveWorkspaceGate } from "./ActiveWorkspaceGate";
import { ActiveTenantSync } from "./ActiveTenantSync";

type ActiveWorkspaceProviderProps = {
  children: ReactNode;
};

function ActiveWorkspaceProvider({ children }: ActiveWorkspaceProviderProps) {
  const router = useRouter();
  const { locale } = useLocale();
  const pathname = usePathname();
  const { organizations } = useOrganizations();
  const { workspaces } = useWorkspaces();

  const { organizationSlug, workspaceSlug } = useMemo(
    () => parseActiveSlugs(pathname),
    [pathname],
  );

  const switchToWorkspace = useCallback(
    (
      targetOrganizationId: string,
      targetWorkspaceId: string,
      fallback?: ActiveWorkspaceFallback,
    ) => {
      const targetOrganization =
        organizations?.find(
          (organization) => organization.id === targetOrganizationId,
        ) ??
        fallback?.organization ??
        null;
      const targetWorkspace =
        workspaces?.find(
          (item) =>
            item.workspace.id === targetWorkspaceId &&
            item.workspace.organizationId === targetOrganizationId,
        )?.workspace ??
        fallback?.workspace ??
        null;

      if (!targetOrganization || !targetWorkspace) return;

      setActiveOrganization(targetOrganization);
      setActiveWorkspace(targetWorkspace);

      router.push(
        `/${locale}/${targetOrganization.slug}/${targetWorkspace.slug}`,
      );
    },
    [organizations, workspaces, locale, router],
  );

  const activeOrganization =
    organizations?.find(
      (organization) => organization.slug === organizationSlug,
    ) ?? null;

  // the active workspace must belong to the active organization
  const activeWorkspace =
    workspaces?.find(
      (item) =>
        item.workspace.slug === workspaceSlug &&
        item.workspace.organizationId === activeOrganization?.id,
    )?.workspace ?? null;

  const value = useMemo<ActiveWorkspaceContextValue>(
    () => ({ activeOrganization, activeWorkspace, switchToWorkspace }),
    [activeOrganization, activeWorkspace, switchToWorkspace],
  );

  return (
    <ActiveWorkspaceContext.Provider value={value}>
      <ActiveTenantSync
        organizationId={activeOrganization?.id ?? null}
        workspaceId={activeWorkspace?.id ?? null}
      />
      <ActiveWorkspaceGate>{children}</ActiveWorkspaceGate>
    </ActiveWorkspaceContext.Provider>
  );
}

export type { ActiveWorkspaceProviderProps };
export { ActiveWorkspaceProvider };
