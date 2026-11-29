import { createContext, useContext } from "react";

import type { PanelUser } from "../user/services/user-service";

import { OutOfContextError } from "@/utils/out-of-context";

type UserContextValue = {
  user: PanelUser | null;
  isLoading: boolean;
  isFetching: boolean;
  isError: boolean;
  isSuccess: boolean;
};

const UserContext = createContext<UserContextValue | null>(null);

function useUser(): UserContextValue {
  const context = useContext(UserContext);

  if (!context) {
    throw new OutOfContextError("useUser", "UserProvider");
  }

  return context;
}

export type { UserContextValue };
export { UserContext, useUser };
