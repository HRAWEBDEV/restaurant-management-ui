import { ThemeController, type ThemeControllerLabels } from "./ThemeController";

export type HeaderToolsLabels = {
  theme: ThemeControllerLabels;
};

export type HeaderToolsProps = {
  labels: HeaderToolsLabels;
};

export function HeaderTools({ labels }: HeaderToolsProps) {
  return (
    <div className="ms-auto flex items-center gap-1 pe-4">
      <ThemeController labels={labels.theme} />
    </div>
  );
}

export type { ThemeControllerLabels };
