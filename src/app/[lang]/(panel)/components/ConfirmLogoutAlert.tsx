"use client";

import * as React from "react";
import { Loader2Icon, LogOutIcon } from "lucide-react";

import { useLogout } from "@/hooks/use-logout";
import { useDictionary } from "@/services/dictionary-context";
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

type ConfirmLogoutAlertProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

function ConfirmLogoutAlert({ open, onOpenChange }: ConfirmLogoutAlertProps) {
  const { logout, isPending } = useLogout();
  const { shared } = useDictionary();
  const labels = shared.logoutConfirm;

  const handleConfirm = React.useCallback(() => {
    void logout()
      .then(() => onOpenChange(false))
      .catch(() => undefined);
  }, [logout, onOpenChange]);

  return (
    <AlertDialog open={open} onOpenChange={(nextOpen) => onOpenChange(nextOpen)}>
      <AlertDialogContent size="sm">
        <AlertDialogHeader>
          <AlertDialogMedia className="text-destructive">
            <LogOutIcon />
          </AlertDialogMedia>
          <AlertDialogTitle>{labels.title}</AlertDialogTitle>
          <AlertDialogDescription>{labels.description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending}>
            {labels.cancel}
          </AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={isPending}
            onClick={handleConfirm}
          >
            {isPending ? (
              <Loader2Icon className="animate-spin" />
            ) : (
              <LogOutIcon />
            )}
            {labels.confirm}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export { ConfirmLogoutAlert };
export type { ConfirmLogoutAlertProps };
