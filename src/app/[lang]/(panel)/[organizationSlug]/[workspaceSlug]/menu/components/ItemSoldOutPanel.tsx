"use client";

import * as React from "react";
import { format } from "date-fns";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CalendarIcon, PackageCheckIcon, PackageXIcon } from "lucide-react";
import { toast } from "sonner";

import type { Dictionary as MenuDictionary } from "@/internalization/dictionaries/menu/dictionary";
import { usePermissions } from "@/app/[lang]/(panel)/services/permissions-context";
import { cn } from "@/lib/utils";
import { useDateFns } from "@/hooks/use-date-fns";
import { useCalendarProps } from "@/hooks/use-calendar-props";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Field,
  FieldDescription,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Spinner } from "@/components/ui/spinner";

import type { MenuItem, SetSoldOutBody } from "../schemas/catalog-item-schema";
import {
  CATALOG_ITEMS_PATH,
  getSetSoldOutErrorStatus,
  restockMenuItem,
  setSoldOut,
} from "../services/catalog-item-service";

type ItemSoldOutPanelProps = {
  item: MenuItem;
  dictionary: MenuDictionary["items"];
};

/**
 * The 86 tab of the item editor. `setSoldOut` accepts an optional ISO
 * expiry (auto-restock at that instant) and `restockMenuItem` clears the
 * state immediately.
 */
function ItemSoldOutPanel({
  item,
  dictionary,
}: ItemSoldOutPanelProps) {
  const editor = dictionary.editor;
  const soldOut = editor.soldOut;
  const soldOutToasts = editor.soldOutToasts;
  const queryClient = useQueryClient();
  const { canWorkspace } = usePermissions();
  const calendarProps = useCalendarProps();
  const dateFns = useDateFns();

  const [untilDate, setUntilDate] = React.useState("");
  const [untilTime, setUntilTime] = React.useState("");

  // The editor's own item query shares the `CATALOG_ITEMS_PATH` prefix, so
  // one prefix invalidation refreshes the list page's cache, the editor's
  // item query, and this panel's keys.
  const queryKey = React.useMemo(
    () => [CATALOG_ITEMS_PATH, item.id],
    [item.id],
  );

  const soldOutMutation = useMutation({
    mutationFn: () => {
      const body: SetSoldOutBody = {};

      if (untilDate) {
        // A local date + `HH:MM` time → ISO date-time for the engine's
        // auto-expiry check.
        const [hours, minutes] = (untilTime || "23:59")
          .split(":")
          .map(Number);

        const expiry = new Date(`${untilDate}T00:00:00`);
        expiry.setHours(hours, minutes, 0, 0);
        body.until = expiry.toISOString();
      } else {
        body.until = null;
      }

      return setSoldOut(item.id, body);
    },
    onSuccess: (data) => {
      if (!data.item) {
        queryClient.invalidateQueries({ queryKey });
        toast.error(soldOutToasts.errors.notFound);

        return;
      }

      queryClient.invalidateQueries({ queryKey: [CATALOG_ITEMS_PATH] });
      toast.success(soldOutToasts.soldOut);
      setUntilDate("");
      setUntilTime("");
    },
    onError: (error) => {
      const status = getSetSoldOutErrorStatus(error);

      if (status === 404) {
        toast.error(soldOutToasts.errors.notFound);

        return;
      }

      if (status === 403) {
        toast.error(soldOutToasts.errors.forbidden);

        return;
      }

      toast.error(soldOutToasts.errors.generic);
    },
  });

  const restockMutation = useMutation({
    mutationFn: () => restockMenuItem(item.id),
    onSuccess: (data) => {
      if (!data.item) {
        queryClient.invalidateQueries({ queryKey });
        toast.error(soldOutToasts.errors.notFound);

        return;
      }

      queryClient.invalidateQueries({ queryKey: [CATALOG_ITEMS_PATH] });
      toast.success(soldOutToasts.restocked);
    },
    onError: (error) => {
      const status = getSetSoldOutErrorStatus(error);

      if (status === 404) {
        toast.error(soldOutToasts.errors.notFound);

        return;
      }

      if (status === 403) {
        toast.error(soldOutToasts.errors.forbidden);

        return;
      }

      toast.error(soldOutToasts.errors.generic);
    },
  });

  const canUpdate = canWorkspace("catalog:item:update");
  const isPending = soldOutMutation.isPending || restockMutation.isPending;
  const selectedDate = untilDate
    ? new Date(`${untilDate}T00:00:00`)
    : undefined;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6">
      <div className="flex items-center gap-2">
        <Badge variant={item.isSoldOut ? "destructive" : "secondary"}>
          {item.isSoldOut
            ? dictionary.list.status.soldOut
            : dictionary.list.status.active}
        </Badge>
        <span className="text-sm text-muted-foreground">
          {item.isSoldOut ? soldOut.statusSoldOut : soldOut.statusActive}
        </span>
      </div>
      {item.isSoldOut && item.soldOutUntil !== null ? (
        <p className="text-sm text-muted-foreground tabular-nums">
          {soldOut.untilLabel}{" "}
          {dateFns.format(dateFns.parseISO(item.soldOutUntil), "d MMMM yyyy, HH:mm", {
            locale: dateFns.locale,
          })}
        </p>
      ) : null}
      {canUpdate ? (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-end gap-3">
            <Field className="w-44">
              <FieldLabel htmlFor="sold-out-date">
                {soldOut.soldOutDate.label}
              </FieldLabel>
              <Popover>
                <PopoverTrigger
                  render={
                    <Button
                      type="button"
                      id="sold-out-date"
                      variant="outline"
                      aria-label={soldOut.soldOutDate.label}
                      disabled={isPending}
                      className={cn(
                        "w-full justify-start font-normal",
                        !untilDate && "text-muted-foreground",
                      )}
                    />
                  }
                >
                  <CalendarIcon />
                  {untilDate
                    ? dateFns.format(
                        dateFns.parseISO(`${untilDate}T00:00:00`),
                        "d MMM yyyy",
                        { locale: dateFns.locale },
                      )
                    : soldOut.soldOutDate.placeholder}
                </PopoverTrigger>
                <PopoverContent align="start" className="w-auto p-0">
                  <Calendar
                    mode="single"
                    {...calendarProps}
                    selected={selectedDate}
                    onSelect={(date) => {
                      if (date) {
                        // ISO Gregorian value for the engine; plain
                        // date-fns formats the underlying local date.
                        setUntilDate(format(date, "yyyy-MM-dd"));
                      }
                    }}
                  />
                </PopoverContent>
              </Popover>
              {untilDate ? (
                <FieldDescription>{soldOut.autoExpiry}</FieldDescription>
              ) : (
                <FieldDescription>{soldOut.noExpiry}</FieldDescription>
              )}
            </Field>
            <Field className="w-32">
              <FieldLabel htmlFor="sold-out-time">
                {soldOut.soldOutTime.label}
              </FieldLabel>
              <Input
                id="sold-out-time"
                type="time"
                value={untilTime}
                onChange={(event) => setUntilTime(event.target.value)}
                placeholder={soldOut.soldOutTime.placeholder}
                disabled={isPending || !untilDate}
              />
            </Field>
            <Button
              type="button"
              variant="destructive"
              disabled={isPending}
              onClick={() => soldOutMutation.mutate()}
            >
              {soldOutMutation.isPending ? (
                <Spinner />
              ) : (
                <PackageXIcon />
              )}
              {soldOut.mark}
            </Button>
          </div>
          {item.isSoldOut ? (
            <div>
              <Button
                type="button"
                variant="outline"
                disabled={isPending}
                onClick={() => restockMutation.mutate()}
              >
                {restockMutation.isPending ? (
                  <Spinner />
                ) : (
                  <PackageCheckIcon />
                )}
                {soldOut.restock}
              </Button>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export type { ItemSoldOutPanelProps };
export { ItemSoldOutPanel };
