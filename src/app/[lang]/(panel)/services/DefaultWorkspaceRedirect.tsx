"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { useLocale } from "@/internalization/locale-context";

import { useOrganizations } from "../organizations/services/organization-context";
import {
  pickDefaultActiveSelection,
  setActiveOrganization,
  setActiveWorkspace,
} from "../utils/local-active-workspace-manager";
import { useWorkspaces } from "../workspaces/services/workspace-context";

function DefaultWorkspaceRedirect() {
  const router = useRouter();
  const { locale } = useLocale();
  const { organizations } = useOrganizations();
  const { workspaces } = useWorkspaces();

  useEffect(() => {
    if (!organizations || !workspaces) return;

    const selection = pickDefaultActiveSelection(organizations, workspaces);

    if (!selection) return;

    setActiveOrganization(selection.organization);
    setActiveWorkspace(selection.workspace);

    router.replace(
      `/${locale}/${selection.organization.slug}/${selection.workspace.slug}`,
    );
  }, [organizations, workspaces, locale, router]);

  return null;
}

export { DefaultWorkspaceRedirect };
