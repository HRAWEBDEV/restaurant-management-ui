import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, test } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import metaFa from "@/internalization/dictionaries/meta/fa.json";
import settingsFa from "@/internalization/dictionaries/settings/fa.json";
import shortcutsFa from "@/internalization/dictionaries/shortcuts/fa.json";
import sharedFa from "@/internalization/dictionaries/shared/fa.json";
import activityFa from "@/internalization/dictionaries/activity/fa.json";
import { DictionaryProvider } from "@/services/DictionaryProvider";
import {
  PermissionsContext,
  type PermissionsContextValue,
} from "@/app/[lang]/(panel)/services/permissions-context";
import { createPermissionsContextValue } from "@/test/permissions";

import { PermissionGate } from "../PermissionGate";

type GatedPermission = "floor:read" | "catalog:read";

function renderGate(permission: GatedPermission, permissions: PermissionsContextValue) {
  return render(
    <DictionaryProvider
      activity={activityFa} meta={metaFa} shared={sharedFa} settings={settingsFa}
  shortcuts={shortcutsFa}>
      <PermissionsContext.Provider value={permissions}>
        <PermissionGate permission={permission}>
          <div data-testid="gated-content">content</div>
        </PermissionGate>
      </PermissionsContext.Provider>
    </DictionaryProvider>,
  );
}

afterEach(cleanup);

describe("PermissionGate", () => {
  test("renders children when the workspace role grants the permission", () => {
    renderGate("floor:read", createPermissionsContextValue());

    expect(screen.getByTestId("gated-content")).toBeInTheDocument();
    expect(
      screen.queryByText(sharedFa.accessDenied.title)
    ).not.toBeInTheDocument();
  });

  test("renders the access denied state when the workspace role lacks the permission", () => {
    // Workspace members hold no floor or catalog grants in the engine's
    // role maps, which the permissions stub mirrors.
    renderGate(
      "floor:read",
      createPermissionsContextValue({ workspaceRole: "member" }),
    );

    expect(screen.getByText(sharedFa.accessDenied.title)).toBeVisible();
    expect(screen.queryByTestId("gated-content")).not.toBeInTheDocument();
  });

  test("renders nothing while the permission catalog is loading", () => {
    const permissions = {
      ...createPermissionsContextValue(),
      isLoading: true,
    };

    const { container } = renderGate("floor:read", permissions);

    expect(container).toBeEmptyDOMElement();
  });

  test("renders nothing while the active workspace role is loading", () => {
    const permissions = {
      ...createPermissionsContextValue(),
      isWorkspaceRoleLoading: true,
    };

    const { container } = renderGate("catalog:read", permissions);

    expect(container).toBeEmptyDOMElement();
  });
});
