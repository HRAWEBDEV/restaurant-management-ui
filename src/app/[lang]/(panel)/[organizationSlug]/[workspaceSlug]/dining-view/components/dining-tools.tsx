"use client";

import * as React from "react";
import { Combobox as ComboboxPrimitive } from "@base-ui/react";
import {
  EraserIcon,
  PanelRightCloseIcon,
  PanelRightOpenIcon,
  Trash2Icon,
} from "lucide-react";

import DinningTableIcon from "@/app/[lang]/(panel)/components/icons/navigation/DinningTableIcon";
import { Button } from "@/components/ui/button";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox";
import { InputGroupAddon } from "@/components/ui/input-group";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

import { useDiningViewContext } from "../services/control/dining-view-context";
import type { FloorSection } from "@/app/[lang]/(panel)/[organizationSlug]/[workspaceSlug]/floor/schemas/floor-section-schema";
import TablesTray from "./tables-tray";

/**
 * The floating pill under the map: the section selector, the sidebar
 * toggle, the tray toggle and the arrangement actions. The tray strip
 * above it is part of this stack.
 */
function DiningTools() {
  const {
    dictionary,
    sections,
    selectedSectionId,
    onSelectSection,
    canvasTables,
    selectedTableIds,
    onToggleTableSelection,
    canArrange,
    onRemoveSelectedTables,
    onClearCanvas,
    isSidebarOpen,
    onToggleSidebar,
    isLoading,
  } = useDiningViewContext();

  const [showTray, setShowTray] = React.useState(true);

  return (
    <div className="absolute inset-x-0 bottom-0 z-4">
      {showTray && <TablesTray />}

      <div className="mx-auto mb-2 flex w-[min(95%,40rem)] items-center gap-1 rounded-full border bg-secondary px-1 py-0.5">
        <SectionCombobox
          sections={sections}
          value={selectedSectionId}
          onValueChange={onSelectSection}
          disabled={isLoading || !selectedSectionId}
        />

        <SidebarToggle
          isOpen={isSidebarOpen}
          onToggle={onToggleSidebar}
          label={isSidebarOpen ? dictionary.sidebar.close : dictionary.sidebar.open}
        />

        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                size="icon-lg"
                variant="outline"
                className="rounded-full"
                aria-label={
                  showTray ? dictionary.tray.hide : dictionary.tray.show
                }
                onClick={() => setShowTray((previous) => !previous)}
              >
                <DinningTableIcon className="size-6" />
              </Button>
            }
          />
          <TooltipContent>
            {showTray ? dictionary.tray.hide : dictionary.tray.show}
          </TooltipContent>
        </Tooltip>

        {canvasTables.length > 0 && (
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  size="icon-lg"
                  variant="outline"
                  className="rounded-full"
                  aria-label={dictionary.tools.clear}
                  disabled={!canArrange}
                  onClick={onClearCanvas}
                >
                  <EraserIcon className="size-5 text-destructive" />
                </Button>
              }
            />
            <TooltipContent>{dictionary.tools.clear}</TooltipContent>
          </Tooltip>
        )}

        {selectedTableIds.length > 0 && (
          <div className="ms-auto flex items-center">
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    size="icon-lg"
                    variant="outline"
                    className="rounded-full"
                    aria-label={dictionary.tools.removeSelected}
                    disabled={!canArrange}
                    onClick={() => {
                      onRemoveSelectedTables();
                      onToggleTableSelection({ tableId: null });
                    }}
                  >
                    <Trash2Icon className="size-5 text-destructive" />
                  </Button>
                }
              />
              <TooltipContent>{dictionary.tools.removeSelected}</TooltipContent>
            </Tooltip>
          </div>
        )}
      </div>
    </div>
  );
}

function SectionCombobox({
  sections,
  value,
  onValueChange,
  disabled,
}: {
  sections: FloorSection[];
  value: string | null;
  onValueChange: (sectionId: string) => void;
  disabled: boolean;
}) {
  const { dictionary } = useDiningViewContext();

  const sectionItems = React.useMemo(
    () =>
      ComboboxPrimitive.createItems(sections, {
        getValue: (section) => section.id,
        getLabel: (section) => section.name,
      }),
    [sections]
  );

  return (
    <Combobox
      items={sectionItems}
      value={value}
      onValueChange={(nextValue) => {
        if (typeof nextValue === "string") onValueChange(nextValue);
      }}
    >
      <ComboboxInput
        showTrigger
        showClear={false}
        disabled={disabled}
        placeholder={dictionary.section.placeholder}
        aria-label={dictionary.section.label}
        className="max-w-44 rounded-full bg-background dark:bg-background"
      >
        <InputGroupAddon align="inline-start">
          {dictionary.section.label}
        </InputGroupAddon>
      </ComboboxInput>
      <ComboboxContent>
        <ComboboxList>
          {sections.map((section) => (
            <ComboboxItem key={section.id} value={section.id}>
              {section.name}
            </ComboboxItem>
          ))}
        </ComboboxList>
        <ComboboxEmpty>{dictionary.section.placeholder}</ComboboxEmpty>
      </ComboboxContent>
    </Combobox>
  );
}

/**
 * The pill's sidebar toggle. The panel sits at the inline end, so the
 * physical `PanelRight*` icons are mirrored in RTL to keep pointing at it.
 */
function SidebarToggle({
  isOpen,
  onToggle,
  label,
}: {
  isOpen: boolean;
  onToggle: () => void;
  label: string;
}) {
  const Icon = isOpen ? PanelRightCloseIcon : PanelRightOpenIcon;

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            size="icon-lg"
            variant="outline"
            className="rounded-full"
            aria-label={label}
            onClick={onToggle}
          >
            <Icon className="size-5 rtl:-scale-x-100" />
          </Button>
        }
      />
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

export { DiningTools as default };
