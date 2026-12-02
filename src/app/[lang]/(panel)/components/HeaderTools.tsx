import {
  LocaleController,
  type LocaleControllerLabels,
} from "./LocaleController";
import { ThemeController, type ThemeControllerLabels } from "./ThemeController";

export type HeaderToolsLabels = {
  locale: LocaleControllerLabels;
  theme: ThemeControllerLabels;
};

export type HeaderToolsProps = {
  labels: HeaderToolsLabels;
};

export function HeaderTools({ labels }: HeaderToolsProps) {
  return (
    <div className="ms-auto flex items-center gap-1 pe-4">
      <LocaleController labels={labels.locale} />
      <ThemeController labels={labels.theme} />
    </div>
  );
}

export type { LocaleControllerLabels, ThemeControllerLabels };
