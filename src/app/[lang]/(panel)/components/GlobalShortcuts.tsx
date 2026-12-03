"use client";

import { useRouter } from "next/navigation";

import { useSettings } from "../settings/services/settings-context";
import { useActiveWorkspace } from "../services/active-workspace-context";
import { useSidebar } from "@/components/ui/sidebar";
import { useLocale } from "@/internalization/locale-context";
import { useAppShortcut } from "@/services/shortcuts/use-app-shortcut";

function GlobalShortcuts() {
  const router = useRouter();
  const { locale } = useLocale();
  const { activeOrganization, activeWorkspace } = useActiveWorkspace();
  const { open } = useSettings();
  const { toggleSidebar } = useSidebar();

  const navigateTo = (url: string) => {
    if (!activeOrganization || !activeWorkspace) {
      return;
    }

    router.push(
      `/${locale}/${activeOrganization.slug}/${activeWorkspace.slug}/${url}`,
    );
  };

  useAppShortcut("nav.dining-view", () => navigateTo("dining-view"));
  useAppShortcut("nav.tables-rack", () => navigateTo("tables-rack"));
  useAppShortcut("nav.new-order", () => navigateTo("new-order"));
  useAppShortcut("sidebar.toggle", () => toggleSidebar());
  useAppShortcut("settings.open", () => open("user"));

  return null;
}

export { GlobalShortcuts };
