"use client";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useDictionary } from "@/services/dictionary-context";
import { formatTemplate } from "@/lib/format-template";

import { ActivityTimeline } from "./activity-timeline";

type ActivityDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The engine's activity entityType, e.g. `catalog_category`. */
  entityType: string;
  entityId: string;
  /** The localized entity noun used in the title and the row sentences. */
  entityLabel: string;
  /** Localized field labels for the diff rows; unknown fields stay raw. */
  fieldLabels?: Record<string, string>;
};

/**
 * The stacked history dialog: opens on top of its host dialog (the form
 * stays open underneath) and hosts the entity's activity timeline. The feed
 * only queries while open.
 */
function ActivityDialog({
  open,
  onOpenChange,
  entityType,
  entityId,
  entityLabel,
  fieldLabels,
}: ActivityDialogProps) {
  const dictionary = useDictionary().activity;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[min(80dvh,36rem)] w-[min(28rem,100%)] flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="shrink-0 border-b px-6 py-4">
          <DialogTitle>
            {formatTemplate(dictionary.title, { entity: entityLabel })}
          </DialogTitle>
        </DialogHeader>
        <ActivityTimeline
          entityType={entityType}
          entityId={entityId}
          enabled={open}
          entityLabel={entityLabel}
          fieldLabels={fieldLabels}
        />
      </DialogContent>
    </Dialog>
  );
}

export type { ActivityDialogProps };
export { ActivityDialog };
