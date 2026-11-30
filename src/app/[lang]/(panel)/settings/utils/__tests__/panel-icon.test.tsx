import { describe, expect, it } from "vitest";

import { SETTINGS_PANELS } from "../../services/settings-context";
import { getSettingsPanelIcon } from "../panel-icon";

describe("getSettingsPanelIcon", () => {
  it.each(SETTINGS_PANELS)(
    "returns an icon element for the %s panel",
    (panel) => {
      const icon = getSettingsPanelIcon(panel);

      expect(icon).not.toBeNull();
    },
  );

  it("applies svg props to the returned icon element", () => {
    const icon = getSettingsPanelIcon(SETTINGS_PANELS[0], {
      className: "size-6",
    });

    expect(icon).toMatchObject({ props: { className: "size-6" } });
  });
});
