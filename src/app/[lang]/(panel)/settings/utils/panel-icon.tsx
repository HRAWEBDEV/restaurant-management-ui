import type { ReactElement, SVGProps } from "react";

import {
  Building2Icon,
  BuildingIcon,
  EyeIcon,
  GlobeIcon,
  InboxIcon,
  KeyboardIcon,
  MonitorSmartphoneIcon,
  PaletteIcon,
  ShieldCheckIcon,
  SlidersHorizontalIcon,
  UserIcon,
  UsersIcon,
  UsersRoundIcon,
  type LucideIcon,
} from "lucide-react";

import type { SettingsPanel } from "../services/settings-context";

const SETTINGS_PANEL_ICONS: Record<SettingsPanel, LucideIcon> = {
  user: UserIcon,
  devices: MonitorSmartphoneIcon,
  inbox: InboxIcon,
  organization: Building2Icon,
  organizationMembers: UsersIcon,
  workspace: BuildingIcon,
  workspaceMembers: UsersRoundIcon,
  rolesAccess: ShieldCheckIcon,
  appearance: PaletteIcon,
  languageRegion: GlobeIcon,
  shortcuts: KeyboardIcon,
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
