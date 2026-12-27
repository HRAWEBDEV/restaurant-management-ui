import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { isActiveLocale } from "@/internalization/localications";
import { getDictionary } from "@/internalization/dictionaries/inventory/dictionary";
import { PermissionGate } from "@/app/[lang]/(panel)/components/PermissionGate";

import { SuppliersList } from "../components/SuppliersList";

type SuppliersPageProps =
  PageProps<"/[lang]/[organizationSlug]/[workspaceSlug]/inventory/suppliers">;

export const instant = false;

export async function generateMetadata({
  params,
}: SuppliersPageProps): Promise<Metadata> {
  const { lang } = await params;

  if (!isActiveLocale(lang)) return {};

  const dictionary = getDictionary(lang);

  return { title: dictionary.suppliers.title };
}

export default async function SuppliersPage({ params }: SuppliersPageProps) {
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
          <SuppliersList dictionary={dictionary.suppliers} />
        </Suspense>
      </PermissionGate>
    </div>
  );
}
