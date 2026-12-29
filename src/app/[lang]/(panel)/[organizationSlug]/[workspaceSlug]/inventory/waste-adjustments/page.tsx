import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { isActiveLocale } from "@/internalization/localications";
import { getDictionary } from "@/internalization/dictionaries/inventory/dictionary";
import { PermissionGate } from "@/app/[lang]/(panel)/components/PermissionGate";

import { WasteAdjustmentsPanel } from "../components/WasteAdjustmentsPanel";

type WasteAdjustmentsPageProps =
  PageProps<"/[lang]/[organizationSlug]/[workspaceSlug]/inventory/waste-adjustments">;

export const instant = false;

export async function generateMetadata({
  params,
}: WasteAdjustmentsPageProps): Promise<Metadata> {
  const { lang } = await params;

  if (!isActiveLocale(lang)) return {};

  const dictionary = getDictionary(lang);

  return { title: dictionary.wasteAdjustments.title };
}

export default async function WasteAdjustmentsPage({
  params,
}: WasteAdjustmentsPageProps) {
  const { lang } = await params;

  if (!isActiveLocale(lang)) notFound();

  // The inventory dictionary is loaded server-side and handed to the client
  // component as a plain prop — loaders are server-only, so the namespace
  // never leaks into the client bundle.
  const dictionary = getDictionary(lang);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 p-4">
      <PermissionGate permission="inventory:read">
        <Suspense fallback={null}>
          <WasteAdjustmentsPanel dictionary={dictionary.wasteAdjustments} />
        </Suspense>
      </PermissionGate>
    </div>
  );
}
