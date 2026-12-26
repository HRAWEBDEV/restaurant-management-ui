import type { ReactNode, SVGProps } from "react";

import { FLOOR_URL, MENU_URL, SETTINGS_URL } from "./nav-items";

import { CogIcon, ChefHatIcon } from "lucide-react";

import DinningTableIcon from "../components/icons/navigation/DinningTableIcon";

type SvgIconComponent = (props: SVGProps<SVGSVGElement>) => ReactNode;

const navIcons: Record<string, SvgIconComponent> = {
  [FLOOR_URL]: DinningTableIcon,
  [MENU_URL]: ChefHatIcon,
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
