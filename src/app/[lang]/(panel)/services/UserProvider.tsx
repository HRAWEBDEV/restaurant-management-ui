"use client";

import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";

import { FullScreenError } from "@/components/FullScreenError";
import { Spinner } from "@/components/ui/spinner";
import { useLogout } from "@/hooks/use-logout";

import {
  USER_INFO_PATH,
  getUserInfo,
  getUserInfoErrorStatus,
} from "../user/services/user-service";
import { UserContext, type UserContextValue } from "./user-context";

type UserProviderProps = {
  children: ReactNode;
};

function UserProvider({ children }: UserProviderProps) {
  const { logout } = useLogout();
  const isRedirecting = useRef(false);
  const { data, error, isPending, refetch } = useQuery({
    queryKey: [USER_INFO_PATH],
    queryFn: getUserInfo,
    retry: (failureCount, failureReason) =>
      failureCount < 3 && getUserInfoErrorStatus(failureReason) !== 401,
  });

  const value = useMemo<UserContextValue>(
    () => ({ user: data?.user ?? null }),
    [data],
  );

  const isUnauthorized = Boolean(
    error && getUserInfoErrorStatus(error) === 401,
  );

  useEffect(() => {
    if (isUnauthorized && !isRedirecting.current) {
      isRedirecting.current = true;
      logout();
    }
  }, [isUnauthorized, logout]);

  if (isPending || isUnauthorized) {
    return (
      <div className="flex min-h-svh items-center justify-center">
        <Spinner className="size-8" />
      </div>
    );
  }

  if (error) {
    return <FullScreenError onRetry={() => refetch()} />;
  }

  if (!data) {
    return null;
  }

  return (
    <UserContext.Provider value={value}>{children}</UserContext.Provider>
  );
}

export type { UserProviderProps };
export { UserProvider };
