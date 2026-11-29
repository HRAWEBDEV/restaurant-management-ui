import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, waitFor } from "@testing-library/react";
import { useQuery } from "@tanstack/react-query";
import { AxiosError, type AxiosResponse } from "axios";
import { ReactQueryProvider } from "../react-query-provider";

const { retryQueryFn } = vi.hoisted(() => ({
  retryQueryFn: vi.fn<() => Promise<string>>(),
}));

function Probe() {
  const query = useQuery({
    queryKey: ["probe"],
    queryFn: () => "works",
  });

  return <span data-testid="probe">{query.data ?? "pending"}</span>;
}

function RetryProbe() {
  const query = useQuery({
    queryKey: ["retry-probe"],
    queryFn: retryQueryFn,
    retryDelay: 0,
  });

  return (
    <span data-testid="probe">
      {query.isError ? "error" : (query.data ?? "pending")}
    </span>
  );
}

function axiosErrorWithStatus(status: number): AxiosError {
  const error = new AxiosError("Request failed");

  error.response = {
    status,
    statusText: "Error",
    headers: {},
    config: {} as AxiosResponse["config"],
    data: {},
  } as AxiosResponse;

  return error;
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("ReactQueryProvider", () => {
  it("provides a query client to children", async () => {
    const { getByTestId } = render(
      <ReactQueryProvider>
        <Probe />
      </ReactQueryProvider>
    );

    await waitFor(() =>
      expect(getByTestId("probe").textContent).toBe("works")
    );
  });

  it("retries failed queries up to 3 times", async () => {
    retryQueryFn
      .mockRejectedValueOnce(new AxiosError("Network Error"))
      .mockRejectedValueOnce(new AxiosError("Network Error"))
      .mockRejectedValueOnce(new AxiosError("Network Error"))
      .mockResolvedValueOnce("works");

    const { getByTestId } = render(
      <ReactQueryProvider>
        <RetryProbe />
      </ReactQueryProvider>
    );

    await waitFor(() =>
      expect(getByTestId("probe").textContent).toBe("works")
    );
    expect(retryQueryFn).toHaveBeenCalledTimes(4);
  });

  it("does not retry queries that fail with 401", async () => {
    retryQueryFn.mockRejectedValue(axiosErrorWithStatus(401));

    const { getByTestId } = render(
      <ReactQueryProvider>
        <RetryProbe />
      </ReactQueryProvider>
    );

    await waitFor(() =>
      expect(getByTestId("probe").textContent).toBe("error")
    );
    expect(retryQueryFn).toHaveBeenCalledTimes(1);
  });
});
