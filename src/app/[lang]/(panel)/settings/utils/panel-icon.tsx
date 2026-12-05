import type { ReactElement, SVGProps } from "react";

import {
  Building2Icon,
  BuildingIcon,
  EyeIcon,
  GlobeIcon,
  InboxIcon,
  KeyboardIcon,
  PaletteIcon,
  SlidersHorizontalIcon,
  UserIcon,
  UsersIcon,
  UsersRoundIcon,
  type LucideIcon,
} from "lucide-react";

import type { SettingsPanel } from "../services/settings-context";

const SETTINGS_PANEL_ICONS: Record<SettingsPanel, LucideIcon> = {
  user: UserIcon,
  inbox: InboxIcon,
  organization: Building2Icon,
  organizationMembers: UsersIcon,
  workspace: BuildingIcon,
  workspaceMembers: UsersRoundIcon,
  appearance: PaletteIcon,
  languageRegion: GlobeIcon,
  accessibility: KeyboardIcon,
  privacyVisibility: EyeIcon,
  advanced: SlidersHorizontalIcon,
};

function getSettingsPanelIcon(
  panel: SettingsPanel,
  props?: SVGProps<SVGSVGElement>,
): ReactElement {
  const Icon = SETTINGS_PANEL_ICONS[panel];

  return <Icon {...props} />;
}

export { getSettingsPanelIcon };
