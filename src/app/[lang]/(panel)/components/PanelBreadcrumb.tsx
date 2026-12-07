"use client";

import { usePathname } from "next/navigation";

import {
  Breadcrumb as BreadcrumbPrimitive,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
} from "@/components/ui/breadcrumb";

import type { NavMainItem } from "@/components/app-sidebar";

import { findActiveNavTitle } from "../utils/active-nav";

type PanelBreadcrumbProps = {
  items: NavMainItem[];
  rootLabel: string;
};

function PanelBreadcrumb({ items, rootLabel }: PanelBreadcrumbProps) {
  const pathname = usePathname();
  const title = findActiveNavTitle(items, pathname) ?? rootLabel;

  return (
    <BreadcrumbPrimitive>
      <BreadcrumbList>
        <BreadcrumbItem>
          <BreadcrumbPage>{title}</BreadcrumbPage>
        </BreadcrumbItem>
      </BreadcrumbList>
    </BreadcrumbPrimitive>
  );
}

export type { PanelBreadcrumbProps };
export { PanelBreadcrumb };
