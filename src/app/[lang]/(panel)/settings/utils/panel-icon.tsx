import type { ReactElement, SVGProps } from "react";

import { PaletteIcon, UserIcon, type LucideIcon } from "lucide-react";

import type { SettingsPanel } from "../services/settings-context";

const SETTINGS_PANEL_ICONS: Record<SettingsPanel, LucideIcon> = {
  appearance: PaletteIcon,
  user: UserIcon,
};

function getSettingsPanelIcon(
  panel: SettingsPanel,
  props?: SVGProps<SVGSVGElement>,
): ReactElement {
  const Icon = SETTINGS_PANEL_ICONS[panel];

  return <Icon {...props} />;
}

export { getSettingsPanelIcon };
