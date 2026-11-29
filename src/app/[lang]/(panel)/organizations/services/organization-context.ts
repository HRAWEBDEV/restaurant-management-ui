import { createContext, useContext } from "react";

import type { PanelOrganization } from "./organization-service";

import { OutOfContextError } from "@/utils/out-of-context";

type OrganizationContextValue = {
  organizations: PanelOrganization[] | null;
  isLoading: boolean;
  isFetching: boolean;
  isError: boolean;
  isSuccess: boolean;
};

const OrganizationContext = createContext<OrganizationContextValue | null>(null);

function useOrganizations(): OrganizationContextValue {
  const context = useContext(OrganizationContext);

  if (!context) {
    throw new OutOfContextError(
      "useOrganizations",
      "OrganizationProvider",
    );
  }

  return context;
}

export type { OrganizationContextValue };
export { OrganizationContext, useOrganizations };
