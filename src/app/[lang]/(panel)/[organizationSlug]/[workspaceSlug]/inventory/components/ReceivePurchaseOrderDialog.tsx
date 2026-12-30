"use client";

import * as React from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";

import type { Dictionary as InventoryDictionary } from "@/internalization/dictionaries/inventory/dictionary";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";

import { useLocale } from "@/internalization/locale-context";
import {
  createReceiveFormSchema,
} from "../schemas/inventory-purchase-order-schema";
import type {
  PurchaseOrderDetail,
  ReceiveFormMessages,
  ReceiveFormValues,
} from "../schemas/inventory-purchase-order-schema";
import {
  INVENTORY_PURCHASE_ORDERS_PATH,
  getPurchaseOrderPath,
  receivePurchaseOrder,
  getTransitionPurchaseOrderErrorStatus,
} from "../services/inventory-purchase-order-service";
import {
  INVENTORY_STOCK_PATH,
} from "../services/inventory-stock-service";

type ReceivePurchaseOrderDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The order to receive against, with its lines. */
  purchaseOrder: PurchaseOrderDetail;
  /** Line ingredient names resolved from the shared ingredients cache. */
  ingredientNames: Map<string, string>;
  dictionary: InventoryDictionary["purchaseOrders"];
  onSuccess?: () => void;
};

/** Quantities are ledger numbers, not money — up to 4 fraction digits. */
function formatQuantity(value: number, localeTag?: string): string {
  return new Intl.NumberFormat(localeTag, {
    maximumFractionDigits: 4,
  }).format(value);
}

/**
 * Prefills each line's entry with the amount still outstanding — the
 * ordered quantity minus what already arrived. An empty entry means
 * "nothing received now for this line"; the body carries only the
 * positive entries (the engine takes the additional amount per line).
 */
function toFormValues(order: PurchaseOrderDetail): ReceiveFormValues {
  return {
    lines: order.lines.map((line) => {
      const remaining = line.quantity - line.receivedQuantity;

      return {
        lineId: line.id,
        quantity: remaining > 0 ? String(remaining) : "",
      };
    }),
  };
}

/**
 * The receive dialog — one row per order line. Receiving is additive and
 * over-receiving is allowed (the ledger is the truth), so the field is a
 * free decimal: a partial delivery simply accumulates on the line. A
 * successful receive writes the engine's returned order through to the
 * detail cache and invalidates the list and the stock projection (each
 * received line appends a receipt movement to the ledger).
 */
function ReceivePurchaseOrderDialog({
  open,
  onOpenChange,
  purchaseOrder,
  ingredientNames,
  dictionary,
  onSuccess,
}: ReceivePurchaseOrderDialogProps) {
  const queryClient = useQueryClient();
  const receiveDictionary = dictionary.receiveDialog;
  const { tag: localeTag } = useLocale();

  const schema = React.useMemo(
    () =>
      createReceiveFormSchema(
        receiveDictionary.messages as ReceiveFormMessages
      ),
    [receiveDictionary],
  );

  const form = useForm<ReceiveFormValues>({
    resolver: zodResolver(schema),
    values: toFormValues(purchaseOrder),
    resetOptions: { keepDirtyValues: true },
  });

  const mutation = useMutation({
    mutationFn: (values: ReceiveFormValues) =>
      receivePurchaseOrder(purchaseOrder.id, {
        lines: values.lines
          .map((row) => ({ lineId: row.lineId, quantity: Number(row.quantity) }))
          .filter((row) => row.quantity > 0),
      }),
    onSuccess: (data) => {
      queryClient.invalidateQueries({
        queryKey: [INVENTORY_PURCHASE_ORDERS_PATH],
      });
      queryClient.invalidateQueries({
        queryKey: [getPurchaseOrderPath(purchaseOrder.id)],
      });
      // Every received line appends a receipt movement to the ledger.
      queryClient.invalidateQueries({ queryKey: [INVENTORY_STOCK_PATH] });

      // The engine returns the order with its updated lines — write it
      // through so a following receive reads the fresh received counts.
      if (data.purchaseOrder) {
        queryClient.setQueryData(
          [getPurchaseOrderPath(purchaseOrder.id)],
          data
        );
      }

      toast.success(dictionary.toasts.received);

      onSuccess?.();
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

  const linesError = form.formState.errors.lines;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[min(90dvh,40rem)] w-[min(32rem,100%)] flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="shrink-0 border-b px-6 py-4">
          <DialogTitle>
            {receiveDictionary.title} — {purchaseOrder.supplierName}
          </DialogTitle>
          <DialogDescription>
            {receiveDictionary.description}
          </DialogDescription>
        </DialogHeader>
        <form
          noValidate
          onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
          className="flex min-h-0 flex-1 flex-col gap-0 overflow-hidden"
        >
          <FieldGroup className="min-h-0 flex-1 gap-3 overflow-x-hidden overflow-y-auto p-6">
            {linesError?.root ? (
              <p className="text-sm text-destructive">
                {String(linesError.root.message ?? "")}
              </p>
            ) : null}
            {purchaseOrder.lines.map((line, index) => {
              const lineError = linesError?.[index]?.quantity;
              const ingredientName =
                ingredientNames.get(line.ingredientId) ?? line.ingredientId;

              return (
                <div
                  key={line.id}
                  className="grid items-end gap-3 rounded-md border p-3 sm:grid-cols-[1fr_auto]"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium">{ingredientName}</p>
                    <p className="text-sm text-muted-foreground tabular-nums">
                      {formatQuantity(line.quantity, localeTag)} {line.unit}
                      {" · "}
                      {formatQuantity(line.receivedQuantity, localeTag)}{" "}
                      {line.unit}
                    </p>
                  </div>
                  <Field
                    data-invalid={lineError ? "" : undefined}
                    className="sm:w-36"
                  >
                    <FieldLabel htmlFor={`receive-line-${line.id}`}>
                      {receiveDictionary.quantityLabel}
                    </FieldLabel>
                    <Controller
                      control={form.control}
                      name={`lines.${index}.quantity` as const}
                      render={({ field }) => (
                        <Input
                          id={`receive-line-${line.id}`}
                          type="text"
                          inputMode="decimal"
                          className="tabular-nums"
                          aria-invalid={Boolean(lineError)}
                          disabled={mutation.isPending}
                          {...field}
                        />
                      )}
                    />
                    {lineError ? <FieldError errors={[lineError]} /> : null}
                  </Field>
                </div>
              );
            })}
          </FieldGroup>
          <DialogFooter className="shrink-0 border-t p-2">
            <Button
              type="button"
              variant="outline"
              disabled={mutation.isPending}
              onClick={() => onOpenChange(false)}
            >
              {receiveDictionary.cancel}
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? <Spinner /> : null}
              {receiveDictionary.submit}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export type { ReceivePurchaseOrderDialogProps };
export { ReceivePurchaseOrderDialog };
