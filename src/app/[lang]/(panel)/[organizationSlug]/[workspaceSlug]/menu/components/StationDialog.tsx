"use client";

import { useState } from "react";

import type { CatalogStation } from "../schemas/catalog-station-schema";
import { StationForm } from "./StationForm";
import type { Dictionary as MenuDictionary } from "@/internalization/dictionaries/menu/dictionary";
import { usePermissions } from "@/app/[lang]/(panel)/services/permissions-context";
import { ActivityDialog } from "@/components/activity-dialog";
import { ActivityHistoryButton } from "@/components/activity-history-button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

type StationDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The station to edit, or `null` to create a new one. */
  station: CatalogStation | null;
  dictionary: MenuDictionary["stations"];
};

/**
 * Create/edit dialog. Hosts the form; closes after a successful submit unless
 * the form's "close after save" toggle is off in create mode (batch entry).
 * In edit mode a history button stacks the station's activity dialog on top
 * of the form — the create mode has no id yet, so there is no history.
 */
function StationDialog({
  open,
  onOpenChange,
  station,
  dictionary,
}: StationDialogProps) {
  const { canWorkspace } = usePermissions();
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);

  const canViewActivity = station !== null && canWorkspace("activity:read");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[min(90dvh,40rem)] w-[min(35rem,100%)] flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="shrink-0 border-b px-6 py-4">
          <DialogTitle>
            {station ? dictionary.form.editTitle : dictionary.form.createTitle}
          </DialogTitle>
        </DialogHeader>
        <StationForm
          station={station}
          dictionary={dictionary}
          onSuccess={() => onOpenChange(false)}
          footerLeading={
            canViewActivity ? (
              <ActivityHistoryButton onClick={() => setIsHistoryOpen(true)} />
            ) : undefined
          }
        />
      </DialogContent>
      {station ? (
        <ActivityDialog
          open={isHistoryOpen}
          onOpenChange={setIsHistoryOpen}
          entityType="kitchen_station"
          entityId={station.id}
          entityLabel={dictionary.history.entityLabel}
          fieldLabels={dictionary.history.fields}
        />
      ) : null}
    </Dialog>
  );
}

export type { StationDialogProps };
export { StationDialog };
