"use client";

import { useCallback } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";

import { useLocale } from "@/internalization/locale-context";
import { useAuthBroadcast } from "@/services/auth-broadcast-context";

type UseLogoutResult = {
  logout: () => void;
};

function useLogout(): UseLogoutResult {
  const { locale } = useLocale();
  const { raiseLogout } = useAuthBroadcast();
  const queryClient = useQueryClient();
  const router = useRouter();

  const logout = useCallback(() => {
    raiseLogout({ reason: "manual" });
    queryClient.clear();
    router.replace(`/${locale}/sign-in`);
  }, [locale, raiseLogout, queryClient, router]);

  return { logout };
}

export { useLogout };
export type { UseLogoutResult };
