import "@testing-library/jest-dom/vitest";
import { expect, test } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { DirectionProvider } from "@/components/ui/direction";
import { SidebarProvider } from "@/components/ui/sidebar";
import { ShieldIcon } from "lucide-react";
import {
  UserContext,
  type UserContextValue,
} from "@/app/[lang]/(panel)/services/user-context";
import fa from "@/internalization/dictionaries/shared/fa.json";

import { AppSidebar } from "../app-sidebar";

const props = {
  labels: {
    workspace: {
      label: fa.sidebar.workspace.label,
      add: fa.sidebar.workspace.add,
    },
    user: fa.sidebar.user,
    search: fa.sidebar.search,
  },
  workspaces: [
    {
      name: fa.sidebar.workspace.placeholder.name,
      description: fa.sidebar.workspace.placeholder.description,
      logo: <ShieldIcon />,
    },
  ],
  navItems: [],
};

const emptyUserContextValue: UserContextValue = {
  user: null,
  isLoading: false,
  isFetching: false,
  isError: false,
  isSuccess: true,
};

function renderSidebar(
  user: UserContextValue["user"] = null,
  overrides: Partial<React.ComponentProps<typeof AppSidebar>> = {}
) {
  return render(
    <UserContext.Provider value={{ ...emptyUserContextValue, user }}>
      <DirectionProvider direction="rtl">
        <SidebarProvider>
          <AppSidebar {...props} {...overrides} />
        </SidebarProvider>
      </DirectionProvider>
    </UserContext.Provider>
  );
}

test("renders localized workspace and user sections", () => {
  const { unmount } = renderSidebar();

  expect(
    screen.getAllByText(fa.sidebar.workspace.placeholder.name).length
  ).toBeGreaterThan(0);
  unmount();
});

test("renders a labeled search box in the sidebar content", () => {
  const { container, unmount } = renderSidebar();

  const content = container.querySelector('[data-slot="sidebar-content"]');
  expect(content).not.toBeNull();
  expect(
    within(content as HTMLElement).getByRole("searchbox", {
      name: fa.sidebar.search.placeholder,
    })
  ).toBeInTheDocument();
  unmount();
});

test("renders the fetched user name and email", () => {
  const { unmount } = renderSidebar({
    id: "1",
    name: "حمید ویسکرمی",
    email: "hamid@example.com",
    emailVerified: true,
    image: null,
    createdAt: "",
    updatedAt: "",
    username: null,
    displayUsername: null,
    firstName: "حمید",
    lastName: "ویسکرمی",
  });

  expect(screen.getAllByText("حمید ویسکرمی").length).toBeGreaterThan(0);
  expect(screen.getAllByText("hamid@example.com").length).toBeGreaterThan(0);
  unmount();
});

test("renders on the right side in RTL and left side in LTR", () => {
  const rtl = renderSidebar();

  expect(
    rtl.container.querySelector('[data-slot="sidebar"]')
  ).toHaveAttribute("data-side", "right");
  rtl.unmount();

  const ltr = render(
    <UserContext.Provider value={emptyUserContextValue}>
      <DirectionProvider direction="ltr">
        <SidebarProvider>
          <AppSidebar {...props} />
        </SidebarProvider>
      </DirectionProvider>
    </UserContext.Provider>
  );

  expect(
    ltr.container.querySelector('[data-slot="sidebar"]')
  ).toHaveAttribute("data-side", "left");
  ltr.unmount();
});

test("renders nothing in the header when no workspace exists", () => {
  const { container } = renderSidebar(null, { workspaces: [] });

  const header = container.querySelector('[data-slot="sidebar-header"]');
  expect(header).toBeDefined();
  expect(
    within(header as HTMLElement).queryAllByText(
      fa.sidebar.workspace.placeholder.name
    )
  ).toHaveLength(0);
});
