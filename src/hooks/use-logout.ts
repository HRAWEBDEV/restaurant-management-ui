"use client";

import { useCallback } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";

import { useLocale } from "@/internalization/locale-context";
import { publishAuthMessage } from "@/services/auth-broadcast";

type UseLogoutOptions = {
  broadcast?: boolean;
};

type UseLogoutResult = {
  logout: () => void;
};

function useLogout({
  broadcast = true,
}: UseLogoutOptions = {}): UseLogoutResult {
  const { locale } = useLocale();
  const queryClient = useQueryClient();
  const router = useRouter();

  const logout = useCallback(() => {
    if (broadcast) {
      publishAuthMessage({ type: "logout" });
    }

    queryClient.clear();
    router.replace(`/${locale}/sign-in`);
  }, [broadcast, locale, queryClient, router]);

  return { logout };
}

export { useLogout };
export type { UseLogoutOptions, UseLogoutResult };
