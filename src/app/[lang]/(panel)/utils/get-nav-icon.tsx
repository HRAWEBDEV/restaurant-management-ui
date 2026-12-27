import type { ReactNode, SVGProps } from "react";

import { FLOOR_URL, DINING_VIEW_URL, MENU_URL, SETTINGS_URL, RESERVATIONS_URL, INVENTORY_URL } from "./nav-items";

import { CogIcon, BoxesIcon, ChefHatIcon, LayoutGridIcon } from "lucide-react";

import DinningTableIcon from "../components/icons/navigation/DinningTableIcon";
import ReservationIcon from "../components/icons/navigation/ReservationIcon";

type SvgIconComponent = (props: SVGProps<SVGSVGElement>) => ReactNode;

const navIcons: Record<string, SvgIconComponent> = {
  [DINING_VIEW_URL]: LayoutGridIcon,
  [FLOOR_URL]: DinningTableIcon,
  [RESERVATIONS_URL]: ReservationIcon,
  [MENU_URL]: ChefHatIcon,
  [INVENTORY_URL]: BoxesIcon,
  [SETTINGS_URL]: CogIcon,
};

function getNavIcon(url: string, svgProps: SVGProps<SVGSVGElement>): ReactNode {
  const Icon = navIcons[url];

  if (!Icon) {
    return null;
  }

  return <Icon {...svgProps} />;
}

export type { SvgIconComponent };
export { getNavIcon };
