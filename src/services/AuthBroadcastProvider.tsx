"use client";

import { useEffect, type ReactNode } from "react";

import { useLogin } from "@/hooks/use-login";
import { useLogout } from "@/hooks/use-logout";

import { subscribeAuthBroadcast } from "./auth-broadcast";

type AuthBroadcastProviderProps = {
  children?: ReactNode;
};

function AuthBroadcastProvider({ children }: AuthBroadcastProviderProps) {
  const { login } = useLogin({ broadcast: false });
  const { logout } = useLogout({ broadcast: false });

  useEffect(
    () =>
      subscribeAuthBroadcast((message) => {
        if (message.type === "login") {
          login();
        } else {
          logout();
        }
      }),
    [login, logout],
  );

  return <>{children}</>;
}

export type { AuthBroadcastProviderProps };
export { AuthBroadcastProvider };
