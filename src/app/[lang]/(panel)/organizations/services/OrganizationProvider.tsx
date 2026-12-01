"use client";

import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";

import { FullScreenError } from "@/components/FullScreenError";
import { LoadingOverlay } from "@/components/LoadingOverlay";
import { Spinner } from "@/components/ui/spinner";
import { useLogout } from "@/hooks/use-logout";

import {
  ORGANIZATIONS_PATH,
  getOrganizations,
  getOrganizationsErrorStatus,
} from "./organization-service";
import {
  OrganizationContext,
  type OrganizationContextValue,
} from "./organization-context";
import { useUser } from "../../services/user-context";

type OrganizationProviderProps = {
  children: ReactNode;
};

function OrganizationProvider({ children }: OrganizationProviderProps) {
  const { logout } = useLogout();
  const { isSuccess: isUserInfoSuccess } = useUser();
  const isRedirecting = useRef(false);
  const { data, error, isLoading, isFetching, isError, isSuccess, refetch } =
    useQuery({
      queryKey: [ORGANIZATIONS_PATH],
      queryFn: getOrganizations,
      enabled: isUserInfoSuccess,
    });

  const value = useMemo<OrganizationContextValue>(
    () => ({
      organizations: data?.organizations ?? null,
      isLoading,
      isFetching,
      isError,
      isSuccess,
    }),
    [data, isLoading, isFetching, isError, isSuccess],
  );

  const isUnauthorized = Boolean(
    error && getOrganizationsErrorStatus(error) === 401,
  );

  useEffect(() => {
    if (isUnauthorized && !isRedirecting.current) {
      isRedirecting.current = true;
      logout();
    }
  }, [isUnauthorized, logout]);

  if (isUnauthorized) {
    return (
      <div className="flex min-h-svh items-center justify-center">
        <Spinner className="size-8" />
      </div>
    );
  }

  if (error) {
    return <FullScreenError onRetry={() => refetch()} />;
  }

  if (isLoading) {
    return (
      <>
        <OrganizationContext.Provider value={value}>
          {children}
        </OrganizationContext.Provider>
        <LoadingOverlay />
      </>
    );
  }

  if (!data) {
    return null;
  }

  return (
    <OrganizationContext.Provider value={value}>
      {children}
    </OrganizationContext.Provider>
  );
}

export type { OrganizationProviderProps };
export { OrganizationProvider };
