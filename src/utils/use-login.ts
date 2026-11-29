"use client";

import { useCallback } from "react";
import { useRouter } from "next/navigation";

import { useLocale } from "@/internalization/locale-context";
import { useAuthBroadcast } from "@/services/auth-broadcast-context";

import type { SignInUser } from "@/app/[lang]/(auth)/services/sign-in-service";

type UseLoginResult = {
  login: (user: SignInUser) => void;
};

function useLogin(): UseLoginResult {
  const { locale } = useLocale();
  const { raiseLogin } = useAuthBroadcast();
  const router = useRouter();

  const login = useCallback(
    (user: SignInUser) => {
      raiseLogin(user);
      router.replace(`/${locale}`);
    },
    [locale, raiseLogin, router],
  );

  return { login };
}

export { useLogin };
export type { UseLoginResult };
