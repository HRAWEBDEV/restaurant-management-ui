"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";

import {
  signOut,
  type SignOutResponse,
} from "@/app/[lang]/(auth)/services/sign-in-service";
import { useLocale } from "@/internalization/locale-context";
import { publishAuthMessage } from "@/services/auth-broadcast";

type UseLogoutOptions = {
  broadcast?: boolean;
};

type UseLogoutResult = {
  error: Error | null;
  isPending: boolean;
  logout: () => Promise<SignOutResponse>;
};

function useLogout({
  broadcast = true,
}: UseLogoutOptions = {}): UseLogoutResult {
  const { locale } = useLocale();
  const queryClient = useQueryClient();
  const router = useRouter();

  const mutation = useMutation({
    mutationFn: () => signOut(),
    onSuccess: () => {
      if (broadcast) {
        publishAuthMessage({ type: "logout" });
      }

      queryClient.clear();
      router.replace(`/${locale}/sign-in`);
    },
  });

  return {
    error: mutation.error,
    isPending: mutation.isPending,
    logout: mutation.mutateAsync,
  };
}

export { useLogout };
export type { UseLogoutOptions, UseLogoutResult };
