"use client";

import { useCallback } from "react";
import { useRouter } from "next/navigation";

import { useLocale } from "@/internalization/locale-context";
import { publishAuthMessage } from "@/services/auth-broadcast";

type UseLoginOptions = {
  broadcast?: boolean;
};

type UseLoginResult = {
  login: () => void;
};

function useLogin({ broadcast = true }: UseLoginOptions = {}): UseLoginResult {
  const { locale } = useLocale();
  const router = useRouter();

  const login = useCallback(() => {
    if (broadcast) {
      publishAuthMessage({ type: "login" });
    }

    router.replace(`/${locale}`);
  }, [broadcast, locale, router]);

  return { login };
}

export { useLogin };
export type { UseLoginOptions, UseLoginResult };
