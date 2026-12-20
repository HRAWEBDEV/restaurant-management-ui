import type { ReactNode, SVGProps } from "react";

import { SETTINGS_URL } from "./nav-items";

import { CogIcon, ChefHatIcon } from "lucide-react";

import DinningTableIcon from "../components/icons/navigation/DinningTableIcon";
import DinnerIcon from "../components/icons/navigation/DinnerIcon";
import DishIcon from "../components/icons/navigation/DishIcon";
import { MENU_URL } from "./nav-items";

type SvgIconComponent = (props: SVGProps<SVGSVGElement>) => ReactNode;

const navIcons: Record<string, SvgIconComponent> = {
  "dining-view": DinnerIcon,
  "tables-rack": DinningTableIcon,
  "new-order": DishIcon,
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
