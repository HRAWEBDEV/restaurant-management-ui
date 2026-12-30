"use client";

import { usePathname } from "next/navigation";

import {
  Breadcrumb as BreadcrumbPrimitive,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";

import type { NavMainItem } from "@/components/app-sidebar";

import { findActiveNavTrail } from "../utils/active-nav";
import { getTenantBasePath } from "../utils/get-tenant-base-path";

type PanelBreadcrumbProps = {
  items: NavMainItem[];
  rootLabel: string;
};

// The chevron separator points right in LTR; mirrored for the RTL locale.
const SEPARATOR_RTL_MIRROR = "rtl:[&>svg]:-scale-x-100";

function PanelBreadcrumb({ items, rootLabel }: PanelBreadcrumbProps) {
  const pathname = usePathname();
  const trail = findActiveNavTrail(items, pathname);
  const tenantBasePath = getTenantBasePath(pathname);

  if (!trail) {
    return (
      <BreadcrumbPrimitive className="hidden lg:flex">
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbPage>{rootLabel}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </BreadcrumbPrimitive>
    );
  }

  return (
    <BreadcrumbPrimitive className="hidden lg:flex">
      <BreadcrumbList>
        <BreadcrumbItem>
          <BreadcrumbLink href={tenantBasePath}>{rootLabel}</BreadcrumbLink>
        </BreadcrumbItem>
        {trail.group ? (
          <>
            <BreadcrumbSeparator className={SEPARATOR_RTL_MIRROR} />
            <BreadcrumbItem>
              {/* Group segments have no index route, so the crumb stays plain text. */}
              <span>{trail.group.title}</span>
            </BreadcrumbItem>
          </>
        ) : null}
        <BreadcrumbSeparator className={SEPARATOR_RTL_MIRROR} />
        <BreadcrumbItem>
          <BreadcrumbPage>{trail.item.title}</BreadcrumbPage>
        </BreadcrumbItem>
      </BreadcrumbList>
    </BreadcrumbPrimitive>
  );
}

export type { PanelBreadcrumbProps };
export { PanelBreadcrumb };
