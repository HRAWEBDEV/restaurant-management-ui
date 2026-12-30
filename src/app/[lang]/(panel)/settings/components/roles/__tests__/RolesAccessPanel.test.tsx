import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";

import metaFa from "@/internalization/dictionaries/meta/fa.json";
import sharedFa from "@/internalization/dictionaries/shared/fa.json";
import settingsFa from "@/internalization/dictionaries/settings/fa.json";
import shortcutsFa from "@/internalization/dictionaries/shortcuts/fa.json";
import activityFa from "@/internalization/dictionaries/activity/fa.json";
import { DictionaryProvider } from "@/services/DictionaryProvider";
import { LocaleProvider } from "@/internalization/LocaleProvider";

import {
  PermissionsContext,
  type PermissionsContextValue,
} from "@/app/[lang]/(panel)/services/permissions-context";
import {
  getPermissionsResponseSchema,
} from "@/app/[lang]/(panel)/workspaces/services/permission-service";

import { RolesAccessPanel } from "../RolesAccessPanel";

/**
 * Custom role→grants fixtures parsed through the real response schema (which
 * tolerates roles without grants via `partialRecord`) so the panel is
 * exercised against a `levels` shape identical to the engine's.
 */
function buildPermissionsValue(rawLevels: unknown): PermissionsContextValue {
  const levels = getPermissionsResponseSchema.parse({
    levels: rawLevels,
  }).levels;

  return {
    levels,
    isLoading: false,
    isFetching: false,
    isError: false,
    isSuccess: true,
    activeOrganizationRole: "owner",
    activeWorkspaceRole: "admin",
    isWorkspaceRoleLoading: false,
    getRolePermissions: (() => []) as unknown as PermissionsContextValue["getRolePermissions"],
    hasPermission: (() => false) as unknown as PermissionsContextValue["hasPermission"],
    canOrganization: (() => false) as unknown as PermissionsContextValue["canOrganization"],
    canWorkspace: (() => false) as unknown as PermissionsContextValue["canWorkspace"],
    can: (() => false) as unknown as PermissionsContextValue["can"],
  };
}

function Providers({
  value,
  children,
}: {
  value: PermissionsContextValue;
  children: ReactNode;
}) {
  return (
    <LocaleProvider locale="fa">
      <DictionaryProvider
        activity={activityFa} meta={metaFa} shared={sharedFa} settings={settingsFa}
        shortcuts={shortcutsFa}
      >
        <PermissionsContext.Provider value={value}>
          {children}
        </PermissionsContext.Provider>
      </DictionaryProvider>
    </LocaleProvider>
  );
}

const testLevels = {
  organization: {
    roles: {
      owner: [
        "organization:read",
        "organization:update",
        "workspace:create",
        "billing:read",
      ],
      admin: ["organization:read"],
    },
  },
  workspace: {
    roles: {
      admin: [
        "workspace:read",
        "workspace:member:add",
        "catalog:read",
        "catalog:item:create",
        "floor:table:merge",
      ],
    },
  },
};

function openRoleCombobox() {
  const trigger = document.querySelector<HTMLElement>(
    '[data-slot="input-group-button"]'
  );

  expect(trigger).not.toBeNull();
  fireEvent.click(trigger!);
}

describe("RolesAccessPanel", () => {
  afterEach(cleanup);

  it("renders the organization level with the owner role by default", () => {
    const { container } = render(
      <Providers value={buildPermissionsValue(testLevels)}>
        <RolesAccessPanel />
      </Providers>
    );

    expect(
      screen.getByRole("heading", { name: "نقش‌ها و دسترسی‌ها" })
    ).toBeInTheDocument();
    expect(container.textContent).toContain("۴ مجوز");
    expect(screen.getByText("مشاهده اطلاعات سازمان")).toBeInTheDocument();
    expect(screen.getByText("ویرایش اطلاعات سازمان")).toBeInTheDocument();
  });

  it("groups grants by domain with localized headers", () => {
    const { container } = render(
      <Providers value={buildPermissionsValue(testLevels)}>
        <RolesAccessPanel />
      </Providers>
    );

    const sections = container.querySelectorAll("section");
    expect(sections).toHaveLength(3);
    expect(sections[0]!.textContent).toContain("مشاهده اطلاعات سازمان");
    expect(sections[1]!.textContent).toContain("ایجاد فضای کاری");
    expect(sections[2]!.textContent).toContain("صورت‌حساب");
  });

  it("switches to the workspace level through the tab", () => {
    render(
      <Providers value={buildPermissionsValue(testLevels)}>
        <RolesAccessPanel />
      </Providers>
    );

    fireEvent.click(screen.getByRole("tab", { name: "فضای کاری" }));

    expect(screen.getByText("مشاهده منو")).toBeInTheDocument();
    expect(screen.getByText("ادغام میزها")).toBeInTheDocument();
    expect(
      screen.queryByText("مشاهده اطلاعات سازمان")
    ).not.toBeInTheDocument();
  });

  it("narrows the role options to the roles present in the catalog", () => {
    render(
      <Providers value={buildPermissionsValue(testLevels)}>
        <RolesAccessPanel />
      </Providers>
    );

    fireEvent.click(screen.getByRole("tab", { name: "فضای کاری" }));
    openRoleCombobox();

    expect(screen.getByRole("option", { name: "مدیر" })).toBeInTheDocument();
    expect(
      screen.queryByRole("option", { name: "عضو" })
    ).not.toBeInTheDocument();
  });

  it("changes the shown grants when another role is picked", () => {
    render(
      <Providers value={buildPermissionsValue(testLevels)}>
        <RolesAccessPanel />
      </Providers>
    );

    openRoleCombobox();
    const adminOption = screen.getByRole("option", { name: "مدیر" });
    fireEvent.pointerDown(adminOption);
    fireEvent.click(adminOption);

    expect(screen.getByText("مشاهده اطلاعات سازمان")).toBeInTheDocument();
    expect(
      screen.queryByText("ویرایش اطلاعات سازمان")
    ).not.toBeInTheDocument();
  });

  it("falls back to the raw identifier for unknown permissions", () => {
    render(
      <Providers
        value={buildPermissionsValue({
          organization: {
            roles: {
              owner: ["brand:new:permission"],
            },
          },
          workspace: {
            roles: {},
          },
        })}
      >
        <RolesAccessPanel />
      </Providers>
    );

    // An unknown permission falls back to its raw identifier as the label,
    // so the panel never breaks when the engine adds new grants.
    expect(screen.getByText("brand:new:permission")).toBeInTheDocument();
  });

  it("shows the empty state for a role without grants", () => {
    render(
      <Providers
        value={buildPermissionsValue({
          organization: {
            roles: {
              owner: [],
            },
          },
          workspace: {
            roles: {},
          },
        })}
      >
        <RolesAccessPanel />
      </Providers>
    );

    expect(
      screen.getByText("این نقش هیچ مجوزی ندارد.")
    ).toBeInTheDocument();
  });

  it("renders the spinner while the catalog is not loaded", () => {
    const value = buildPermissionsValue(testLevels);

    render(
      <Providers value={{ ...value, levels: null }}>
        <RolesAccessPanel />
      </Providers>
    );

    expect(screen.queryByRole("heading")).not.toBeInTheDocument();
    expect(screen.getByRole("status")).toBeInTheDocument();
  });
});
