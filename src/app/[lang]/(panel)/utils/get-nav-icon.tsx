import type { ReactNode, SVGProps } from "react";

import DinningTableIcon from "../components/icons/navigation/DinningTableIcon";
import DinnerIcon from "../components/icons/navigation/DinnerIcon";
import DishIcon from "../components/icons/navigation/DishIcon";

type SvgIconComponent = (props: SVGProps<SVGSVGElement>) => ReactNode;

const navIcons: Record<string, SvgIconComponent> = {
  "dining-view": DinnerIcon,
  "tables-rack": DinningTableIcon,
  "new-order": DishIcon,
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
