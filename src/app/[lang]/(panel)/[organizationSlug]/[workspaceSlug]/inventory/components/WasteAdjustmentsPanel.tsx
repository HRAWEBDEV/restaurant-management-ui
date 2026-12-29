"use client";

import { useState } from "react";

import type { Dictionary as InventoryDictionary } from "@/internalization/dictionaries/inventory/dictionary";
import { usePermissions } from "@/app/[lang]/(panel)/services/permissions-context";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

import type { MovementMode } from "../schemas/inventory-movement-schema";
import { MovementDialog } from "./MovementDialog";

type WasteAdjustmentsPanelProps = {
  dictionary: InventoryDictionary["wasteAdjustments"];
} & React.ComponentProps<"div">;

/**
 * The two direct ledger entry points on one surface. There is no list to
 * render — movements are projections behind the stock page — so the panel
 * is two action cards, each behind its own grant (`inventory:waste:record`
 * and `inventory:adjust:create`). The cards' descriptions carry the sign
 * discipline of each entry point.
 */
function WasteAdjustmentsPanel({
  dictionary,
  className,
  ...props
}: WasteAdjustmentsPanelProps) {
  const { canWorkspace } = usePermissions();
  const canWaste = canWorkspace("inventory:waste:record");
  const canAdjust = canWorkspace("inventory:adjust:create");
  const [mode, setMode] = useState<MovementMode | null>(null);

  const cards: Array<{
    mode: MovementMode;
    enabled: boolean;
    title: string;
    description: string;
  }> = [
    {
      mode: "waste",
      enabled: canWaste,
      title: dictionary.waste.cardTitle,
      description: dictionary.waste.cardDescription,
    },
    {
      mode: "adjustment",
      enabled: canAdjust,
      title: dictionary.adjustment.cardTitle,
      description: dictionary.adjustment.cardDescription,
    },
  ];

  return (
    <div
      className={cn("flex min-h-0 flex-1 flex-col gap-4", className)}
      {...props}
    >
      <div className="flex items-center gap-2">
        <h2 className="text-lg font-semibold">{dictionary.title}</h2>
      </div>
      <p className="max-w-2xl text-sm text-muted-foreground">
        {dictionary.description}
      </p>
      {canWaste || canAdjust ? (
        <div className="grid max-w-2xl gap-4 sm:grid-cols-2">
          {cards
            .filter((card) => card.enabled)
            .map((card) => (
              <div
                key={card.mode}
                className="flex flex-col gap-3 rounded-md border p-4"
              >
                <div className="flex flex-col gap-1">
                  <h3 className="font-medium">{card.title}</h3>
                  <p className="text-sm text-muted-foreground">
                    {card.description}
                  </p>
                </div>
                <Button
                  variant="outline"
                  className="self-start"
                  onClick={() => setMode(card.mode)}
                >
                  {dictionary.form.submit}
                </Button>
              </div>
            ))}
        </div>
      ) : null}
      <MovementDialog
        mode={mode ?? "waste"}
        open={mode !== null}
        onOpenChange={(open) => {
          if (!open) setMode(null);
        }}
        dictionary={dictionary}
      />
    </div>
  );
}

export type { WasteAdjustmentsPanelProps };
export { WasteAdjustmentsPanel };
