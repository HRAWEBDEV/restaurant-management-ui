"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BanIcon,
  CheckIcon,
  Loader2Icon,
  PackageCheckIcon,
  SendIcon,
  XIcon,
} from "lucide-react";
import { toast } from "sonner";

import type { Dictionary as InventoryDictionary } from "@/internalization/dictionaries/inventory/dictionary";
import { cn } from "@/lib/utils";
import { useActiveWorkspace } from "@/app/[lang]/(panel)/services/active-workspace-context";
import { usePermissions } from "@/app/[lang]/(panel)/services/permissions-context";
import { useLocale } from "@/internalization/locale-context";
import { useDateFns } from "@/hooks/use-date-fns";
import { ActivityDialog } from "@/components/activity-dialog";
import { ActivityHistoryButton } from "@/components/activity-history-button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatMinorUnits } from "@/lib/format-money";

import { INVENTORY_INGREDIENTS_PATH, getIngredients } from "../services/inventory-ingredient-service";
import type { PurchaseOrderSummary } from "../schemas/inventory-purchase-order-schema";
import type { PurchaseOrderStatus } from "../schemas/inventory-purchase-order-schema";
import {
  INVENTORY_PURCHASE_ORDERS_PATH,
  cancelPurchaseOrder,
  closePurchaseOrder,
  getPurchaseOrder,
  getPurchaseOrderPath,
  getTransitionPurchaseOrderErrorStatus,
  sendPurchaseOrder,
} from "../services/inventory-purchase-order-service";
import { ReceivePurchaseOrderDialog } from "./ReceivePurchaseOrderDialog";

type PurchaseOrderDetailDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The summary picked from the list; the lines come from the by-id read. */
  purchaseOrder: PurchaseOrderSummary;
  dictionary: InventoryDictionary["purchaseOrders"];
};

type TransitionKind = "send" | "close" | "cancel";

const TRANSITION_ICONS: Record<TransitionKind, React.ReactNode> = {
  send: <SendIcon />,
  close: <CheckIcon />,
  cancel: <BanIcon />,
};

/** Badge variant per status — cancelled is the only destructive state. */
const STATUS_BADGE_VARIANTS: Record<
  PurchaseOrderStatus,
  "default" | "secondary" | "outline" | "destructive"
> = {
  draft: "outline",
  sent: "secondary",
  received: "secondary",
  closed: "outline",
  cancelled: "destructive",
};

/** Quantities are ledger numbers, not money — up to 4 fraction digits. */
function formatQuantity(value: number, localeTag?: string): string {
  return new Intl.NumberFormat(localeTag, {
    maximumFractionDigits: 4,
  }).format(value);
}

/**
 * The purchase order detail — the only surface that carries the lines.
 * Read-only by design (the engine has no update route): the footer offers
 * the status-legal transitions (send / receive / close / cancel), all
 * gated by `inventory:purchase:update`. Receive stacks its own dialog on
 * top; the send/close/cancel transitions confirm first.
 */
function PurchaseOrderDetailDialog({
  open,
  onOpenChange,
  purchaseOrder,
  dictionary,
}: PurchaseOrderDetailDialogProps) {
  const queryClient = useQueryClient();
  const detailDictionary = dictionary.detail;
  const listDictionary = dictionary.list;
  const { canWorkspace } = usePermissions();
  const { activeWorkspace } = useActiveWorkspace();
  const { tag: localeTag } = useLocale();
  const dateFns = useDateFns();
  const currency = activeWorkspace?.currency ?? "";
  const minorUnits = activeWorkspace?.minorUnits ?? 2;

  const [transitionTarget, setTransitionTarget] =
    React.useState<TransitionKind | null>(null);
  const [isReceiveOpen, setIsReceiveOpen] = React.useState(false);
  const [isHistoryOpen, setIsHistoryOpen] = React.useState(false);

  const detailQuery = useQuery({
    queryKey: [getPurchaseOrderPath(purchaseOrder.id)],
    queryFn: () => getPurchaseOrder(purchaseOrder.id),
    enabled: open,
  });

  // Line ingredient names resolve through the shared ingredients cache —
  // the same key the ingredients list and movement forms use.
  const ingredientsQuery = useQuery({
    queryKey: [INVENTORY_INGREDIENTS_PATH],
    queryFn: getIngredients,
    enabled: open,
  });

  const ingredientNames = React.useMemo(() => {
    const map = new Map<string, string>();

    for (const ingredient of ingredientsQuery.data?.ingredients ?? []) {
      map.set(ingredient.id, ingredient.name);
    }

    return map;
  }, [ingredientsQuery.data]);

  const detail = detailQuery.data?.purchaseOrder ?? null;

  const canUpdate = canWorkspace("inventory:purchase:update");
  const canViewActivity = canWorkspace("activity:read");

  const transitionMutation = useMutation({
    mutationFn: (kind: TransitionKind) =>
      kind === "send"
        ? sendPurchaseOrder(purchaseOrder.id)
        : kind === "close"
          ? closePurchaseOrder(purchaseOrder.id)
          : cancelPurchaseOrder(purchaseOrder.id),
    onSuccess: (_data, kind) => {
      queryClient.invalidateQueries({
        queryKey: [INVENTORY_PURCHASE_ORDERS_PATH],
      });
      queryClient.invalidateQueries({
        queryKey: [getPurchaseOrderPath(purchaseOrder.id)],
      });

      toast.success(
        kind === "send"
          ? dictionary.toasts.sent
          : kind === "close"
            ? dictionary.toasts.closed
            : dictionary.toasts.cancelled
      );
      setTransitionTarget(null);
    },
    onError: (error) => {
      const status = getTransitionPurchaseOrderErrorStatus(error);

      if (status === 409) {
        toast.error(dictionary.toasts.errors.conflict);

        return;
      }

      if (status === 404) {
        toast.error(dictionary.toasts.errors.notFound);

        return;
      }

      if (status === 403) {
        toast.error(dictionary.toasts.errors.forbidden);

        return;
      }

      toast.error(dictionary.toasts.errors.generic);
    },
  });

  const status = purchaseOrder.status;
  const statusLabel = listDictionary.status[status];
  const canSend = canUpdate && status === "draft";
  const canReceive = canUpdate && (status === "sent" || status === "received");
  const canClose = canUpdate && status === "received";
  const canCancel = canUpdate && (status === "draft" || status === "sent");

  const formatDate = (iso: string | null) =>
    iso
      ? dateFns.format(dateFns.parseISO(iso), "d MMMM yyyy", {
          locale: dateFns.locale,
        })
      : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[min(90dvh,44rem)] w-[min(48rem,100%)] flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="shrink-0 border-b px-6 py-4">
          <DialogTitle>
            {detailDictionary.title} — {purchaseOrder.supplierName}
          </DialogTitle>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Badge variant={STATUS_BADGE_VARIANTS[status]}>
              {statusLabel}
            </Badge>
            {canViewActivity ? (
              <ActivityHistoryButton onClick={() => setIsHistoryOpen(true)} />
            ) : null}
          </div>
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="grid gap-3 px-6 py-4 sm:grid-cols-2">
            <DetailInfoRow
              label={detailDictionary.reference}
              value={purchaseOrder.reference ?? detailDictionary.unknownIngredient}
            />
            <DetailInfoRow
              label={detailDictionary.expectedAt}
              value={formatDate(purchaseOrder.expectedAt) ?? detailDictionary.unknownIngredient}
            />
            <DetailInfoRow
              label={detailDictionary.receivedAt}
              value={formatDate(purchaseOrder.receivedAt) ?? detailDictionary.unknownIngredient}
            />
            <DetailInfoRow
              label={detailDictionary.createdAt}
              value={formatDate(purchaseOrder.createdAt) ?? detailDictionary.unknownIngredient}
            />
          </div>
          <div className="px-6 pb-4">
            <h4 className="mb-2 text-sm font-medium">
              {detailDictionary.linesTitle}
            </h4>
            {detailQuery.isPending ? (
              <div className="flex h-24 items-center justify-center gap-2 text-sm text-muted-foreground">
                <Spinner />
                {detailDictionary.loading}
              </div>
            ) : detail === null ? (
              <div className="flex h-24 items-center justify-center text-sm text-muted-foreground">
                {detailDictionary.notFound}
              </div>
            ) : (
              <div className="overflow-hidden rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow className="divide-x">
                      {Object.values(detailDictionary.columns).map(
                        (label) => (
                          <TableHead key={label} className="text-start">
                            {label}
                          </TableHead>
                        )
                      )}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {detail.lines.map((line) => (
                      <TableRow key={line.id} className="divide-x">
                        <TableCell>
                          <span className="block truncate">
                            {ingredientNames.get(line.ingredientId) ??
                              detailDictionary.unknownIngredient}
                          </span>
                        </TableCell>
                        <TableCell className="tabular-nums">
                          {formatQuantity(line.quantity, localeTag)}
                        </TableCell>
                        <TableCell className="tabular-nums">
                          {formatQuantity(line.receivedQuantity, localeTag)}
                        </TableCell>
                        <TableCell>{line.unit}</TableCell>
                        <TableCell className="tabular-nums">
                          {formatMinorUnits(
                            line.unitCost,
                            currency,
                            minorUnits,
                            localeTag
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </div>
        </div>
        {canSend || canReceive || canClose || canCancel ? (
          <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t p-2">
            {canCancel ? (
              <Button
                variant="outline"
                disabled={transitionMutation.isPending}
                onClick={() => setTransitionTarget("cancel")}
              >
                <XIcon />
                {listDictionary.rowMenu.cancel}
              </Button>
            ) : null}
            {canSend ? (
              <Button
                disabled={transitionMutation.isPending}
                onClick={() => setTransitionTarget("send")}
              >
                <SendIcon />
                {listDictionary.rowMenu.send}
              </Button>
            ) : null}
            {canReceive ? (
              <Button
                disabled={
                  transitionMutation.isPending || detailQuery.isPending
                }
                onClick={() => setIsReceiveOpen(true)}
              >
                <PackageCheckIcon />
                {listDictionary.rowMenu.receive}
              </Button>
            ) : null}
            {canClose ? (
              <Button
                disabled={transitionMutation.isPending}
                onClick={() => setTransitionTarget("close")}
              >
                <CheckIcon />
                {listDictionary.rowMenu.close}
              </Button>
            ) : null}
          </div>
        ) : null}
      </DialogContent>
      {detail !== null ? (
        <ReceivePurchaseOrderDialog
          open={isReceiveOpen}
          onOpenChange={setIsReceiveOpen}
          purchaseOrder={detail}
          ingredientNames={ingredientNames}
          dictionary={dictionary}
          onSuccess={() => setIsReceiveOpen(false)}
        />
      ) : null}
      {isHistoryOpen ? (
        <ActivityDialog
          open={isHistoryOpen}
          onOpenChange={setIsHistoryOpen}
          entityType="purchase_order"
          entityId={purchaseOrder.id}
          entityLabel={dictionary.history.entityLabel}
          fieldLabels={dictionary.history.fields}
        />
      ) : null}
      <AlertDialog
        open={transitionTarget !== null}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setTransitionTarget(null);
        }}
      >
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogMedia>
              {transitionTarget
                ? TRANSITION_ICONS[transitionTarget]
                : null}
            </AlertDialogMedia>
            <AlertDialogTitle>
              {transitionTarget
                ? dictionary.confirmDialogs[transitionTarget].title
                : null}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {transitionTarget
                ? dictionary.confirmDialogs[transitionTarget].description
                : null}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={transitionMutation.isPending}>
              {transitionTarget
                ? dictionary.confirmDialogs[transitionTarget].cancel
                : null}
            </AlertDialogCancel>
            <AlertDialogAction
              variant={transitionTarget === "cancel" ? "destructive" : "default"}
              disabled={transitionMutation.isPending}
              onClick={() =>
                transitionTarget && transitionMutation.mutate(transitionTarget)
              }
            >
              {transitionMutation.isPending ? (
                <Loader2Icon className="animate-spin" />
              ) : transitionTarget ? (
                TRANSITION_ICONS[transitionTarget]
              ) : null}
              {transitionTarget
                ? dictionary.confirmDialogs[transitionTarget].confirm
                : null}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Dialog>
  );
}

function DetailInfoRow({
  label,
  value,
  className,
}: {
  label: string;
  value: string;
  className?: string;
}) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-0.5", className)}>
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="truncate text-sm font-medium">{value}</span>
    </div>
  );
}

export type { PurchaseOrderDetailDialogProps };
export { PurchaseOrderDetailDialog };
