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
import type { PurchaseOrderSummary } from "../schemas/inventory-purchase-order-schema";
import type { PurchaseOrderFormMode } from "./PurchaseOrderForm";
import {
  INVENTORY_PURCHASE_ORDERS_PATH,
  cancelPurchaseOrder,
  closePurchaseOrder,
  getPurchaseOrder,
  getPurchaseOrderPath,
  getTransitionPurchaseOrderErrorStatus,
  sendPurchaseOrder,
} from "../services/inventory-purchase-order-service";
import {
  INVENTORY_INGREDIENTS_PATH,
  getIngredients,
} from "../services/inventory-ingredient-service";
import { PurchaseOrderForm } from "./PurchaseOrderForm";
import { ReceivePurchaseOrderDialog } from "./ReceivePurchaseOrderDialog";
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
import {
  Alert,
  AlertAction,
  AlertDescription,
  AlertTitle,
} from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { usePermissions } from "@/app/[lang]/(panel)/services/permissions-context";

type PurchaseOrderDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  dictionary: InventoryDictionary["purchaseOrders"];
  mode: PurchaseOrderFormMode;
  /** The workspace's base-unit display names, for the quantity hint. */
  baseUnitLabels: InventoryDictionary["stock"]["units"];
  /**
   * The summary picked from the list (edit/view modes); the lines and the
   * fresh status come from the by-id read.
   */
  purchaseOrder?: PurchaseOrderSummary | null;
};

type TransitionKind = "send" | "close" | "cancel";

const TRANSITION_ICONS: Record<TransitionKind, React.ReactNode> = {
  send: <SendIcon />,
  close: <CheckIcon />,
  cancel: <BanIcon />,
};

/** Badge variant per status — cancelled is the only destructive state. */
const STATUS_BADGE_VARIANTS: Record<
  InventoryDictionary["purchaseOrders"]["list"]["status"][keyof InventoryDictionary["purchaseOrders"]["list"]["status"]],
  "default" | "secondary" | "outline" | "destructive"
> = {
  draft: "outline",
  sent: "secondary",
  received: "secondary",
  closed: "outline",
  cancelled: "destructive",
};

/**
 * The purchase order dialog, shared by all three surfaces: `create` builds
 * a new draft, `edit` patches a draft (header fields + line replacement)
 * through the update PATCH, and `view` previews the order with the exact
 * same form shape and every input locked. The status lives in an Alert box
 * on top of the form — never in the header, which carries only the title —
 * and the view footer offers the status-legal transitions (send / receive
 * / close / cancel), all gated by `inventory:purchase:update`. Receive
 * stacks its own dialog on top; the send/close/cancel transitions confirm
 * first.
 */
function PurchaseOrderDialog({
  open,
  onOpenChange,
  dictionary,
  mode,
  baseUnitLabels,
  purchaseOrder = null,
}: PurchaseOrderDialogProps) {
  const queryClient = useQueryClient();
  const { canWorkspace } = usePermissions();
  const detailDictionary = dictionary.detail;
  const listDictionary = dictionary.list;
  const isCreate = mode === "create";

  const [transitionTarget, setTransitionTarget] =
    React.useState<TransitionKind | null>(null);
  const [isReceiveOpen, setIsReceiveOpen] = React.useState(false);
  const [isHistoryOpen, setIsHistoryOpen] = React.useState(false);

  const detailQuery = useQuery({
    queryKey: [getPurchaseOrderPath(purchaseOrder?.id ?? "")],
    queryFn: () => getPurchaseOrder(purchaseOrder!.id),
    enabled: open && !isCreate && purchaseOrder !== null,
  });

  // Line ingredient names resolve through the shared ingredients cache —
  // the same key the form's ingredient selects and the movement forms use.
  const ingredientsQuery = useQuery({
    queryKey: [INVENTORY_INGREDIENTS_PATH],
    queryFn: getIngredients,
    enabled: open && !isCreate,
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
        ? sendPurchaseOrder(purchaseOrder!.id)
        : kind === "close"
          ? closePurchaseOrder(purchaseOrder!.id)
          : cancelPurchaseOrder(purchaseOrder!.id),
    onSuccess: (_data, kind) => {
      queryClient.invalidateQueries({
        queryKey: [INVENTORY_PURCHASE_ORDERS_PATH],
      });
      queryClient.invalidateQueries({
        queryKey: [getPurchaseOrderPath(purchaseOrder!.id)],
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
      setTransitionTarget(null);
    },
  });

  const status = detail?.status ?? purchaseOrder?.status ?? null;
  const statusLabel = status ? listDictionary.status[status] : null;
  const canSend = canUpdate && status === "draft";
  const canReceive = canUpdate && (status === "sent" || status === "received");
  const canClose = canUpdate && status === "received";
  const canCancel = canUpdate && (status === "draft" || status === "sent");

  const title = isCreate
    ? dictionary.form.createTitle
    : mode === "edit"
      ? dictionary.form.editTitle
      : `${detailDictionary.title} — ${purchaseOrder?.supplierName ?? ""}`;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[min(90dvh,40rem)] w-[min(38rem,100%)] flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="shrink-0 border-b px-6 py-4">
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        {isCreate ? (
          <PurchaseOrderForm
            dictionary={dictionary}
            baseUnitLabels={baseUnitLabels}
            onSuccess={() => onOpenChange(false)}
          />
        ) : detailQuery.isPending ? (
          <div className="flex min-h-40 flex-1 items-center justify-center gap-2 text-sm text-muted-foreground">
            <Spinner />
            {detailDictionary.loading}
          </div>
        ) : detail === null ? (
          <div className="flex min-h-40 flex-1 items-center justify-center text-sm text-muted-foreground">
            {detailDictionary.notFound}
          </div>
        ) : (
          <>
            {/* The status moved out of the header into this Alert box,
                which also carries the activity (history) icon. */}
            <div className="shrink-0 px-6 pt-4">
              <Alert
                variant={status === "cancelled" ? "destructive" : "default"}
              >
                <AlertTitle className="flex items-center gap-2">
                  <Badge variant={STATUS_BADGE_VARIANTS[status!]}>
                    {statusLabel}
                  </Badge>
                </AlertTitle>
                <AlertDescription className="text-xs">
                  {mode === "edit"
                    ? dictionary.form.statusAlert.edit
                    : dictionary.form.statusAlert.view}
                </AlertDescription>
                {canViewActivity ? (
                  <AlertAction>
                    <ActivityHistoryButton
                      onClick={() => setIsHistoryOpen(true)}
                    />
                  </AlertAction>
                ) : null}
              </Alert>
            </div>
            <PurchaseOrderForm
              key={detail.id}
              mode={mode}
              purchaseOrderId={detail.id}
              detail={detail}
              dictionary={dictionary}
              baseUnitLabels={baseUnitLabels}
              onSuccess={() => onOpenChange(false)}
            />
            {mode === "view" &&
            (canSend || canReceive || canClose || canCancel) ? (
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
                    disabled={transitionMutation.isPending}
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
          </>
        )}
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
      {isHistoryOpen && purchaseOrder !== null ? (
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

export type { PurchaseOrderDialogProps };
export { PurchaseOrderDialog };
