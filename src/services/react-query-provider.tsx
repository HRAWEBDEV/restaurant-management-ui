"use client";

import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { isAxiosError } from "axios";

const MAX_QUERY_RETRIES = 3;

function shouldRetryQuery(
  failureCount: number,
  failureReason: unknown,
): boolean {
  const status = isAxiosError(failureReason)
    ? failureReason.response?.status
    : undefined;

  return failureCount < MAX_QUERY_RETRIES && status !== 401;
}

type ReactQueryProviderProps = {
  children: React.ReactNode;
};

function ReactQueryProvider({ children }: ReactQueryProviderProps) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 60 * 1000,
            refetchOnWindowFocus: false,
            retry: shouldRetryQuery,
          },
        },
      }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      {children}
      <ReactQueryDevtools initialIsOpen={false} buttonPosition="bottom-left" />
    </QueryClientProvider>
  );
}

export type { ReactQueryProviderProps };
export { ReactQueryProvider, shouldRetryQuery };
