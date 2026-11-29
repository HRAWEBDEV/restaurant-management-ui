import "@testing-library/jest-dom/vitest";
import { expect, test } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { DirectionProvider } from "@/components/ui/direction";
import { SidebarProvider } from "@/components/ui/sidebar";
import { ShieldIcon } from "lucide-react";
import fa from "@/internalization/dictionaries/panel/fa.json";

import { AppSidebar } from "../app-sidebar";

const props = {
  labels: {
    workspace: {
      label: fa.sidebar.workspace.label,
      add: fa.sidebar.workspace.add,
    },
    nav: fa.sidebar.nav.label,
    user: {
      account: fa.sidebar.user.account,
      notifications: fa.sidebar.user.notifications,
      logout: fa.sidebar.user.logout,
    },
  },
  workspaces: [
    {
      name: fa.sidebar.workspace.placeholder.name,
      description: fa.sidebar.workspace.placeholder.description,
      logo: <ShieldIcon />,
    },
  ],
  navItems: [
    {
      title: fa.sidebar.nav.items[0].title,
      url: "/fa/dashboard",
      icon: <ShieldIcon />,
    },
  ],
  user: {
    name: fa.sidebar.user.placeholder.name,
    email: fa.sidebar.user.placeholder.email,
  },
};

test("renders localized nav, workspace and user sections", () => {
  render(
    <DirectionProvider direction="rtl">
      <SidebarProvider>
        <AppSidebar {...props} />
      </SidebarProvider>
    </DirectionProvider>
  );

  expect(
    screen.getAllByText(fa.sidebar.nav.items[0].title).length
  ).toBeGreaterThan(0);
  expect(
    screen.getAllByText(fa.sidebar.workspace.placeholder.name).length
  ).toBeGreaterThan(0);
  expect(screen.getByText(fa.sidebar.user.placeholder.email)).toBeDefined();
  expect(screen.getByText(fa.sidebar.nav.label)).toBeDefined();
});

test("renders on the right side in RTL and left side in LTR", () => {
  const rtl = render(
    <DirectionProvider direction="rtl">
      <SidebarProvider>
        <AppSidebar {...props} />
      </SidebarProvider>
    </DirectionProvider>
  );

  expect(
    rtl.container.querySelector('[data-slot="sidebar"]')
  ).toHaveAttribute("data-side", "right");
  rtl.unmount();

  const ltr = render(
    <DirectionProvider direction="ltr">
      <SidebarProvider>
        <AppSidebar {...props} />
      </SidebarProvider>
    </DirectionProvider>
  );

  expect(
    ltr.container.querySelector('[data-slot="sidebar"]')
  ).toHaveAttribute("data-side", "left");
  ltr.unmount();
});

test("renders nothing in the header when no workspace exists", () => {
  const { container } = render(
    <DirectionProvider direction="rtl">
      <SidebarProvider>
        <AppSidebar {...props} workspaces={[]} />
      </SidebarProvider>
    </DirectionProvider>
  );

  const header = container.querySelector('[data-slot="sidebar-header"]');
  expect(header).toBeDefined();
  expect(
    within(header as HTMLElement).queryAllByText(
      fa.sidebar.workspace.placeholder.name
    )
  ).toHaveLength(0);
});
