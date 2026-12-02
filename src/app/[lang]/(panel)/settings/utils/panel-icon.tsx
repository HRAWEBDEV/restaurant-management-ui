import type { ReactElement, SVGProps } from "react";

import {
  AccessibilityIcon,
  EyeIcon,
  GlobeIcon,
  PaletteIcon,
  SlidersHorizontalIcon,
  UserIcon,
  type LucideIcon,
} from "lucide-react";

import type { SettingsPanel } from "../services/settings-context";

const SETTINGS_PANEL_ICONS: Record<SettingsPanel, LucideIcon> = {
  user: UserIcon,
  appearance: PaletteIcon,
  languageRegion: GlobeIcon,
  accessibility: AccessibilityIcon,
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
