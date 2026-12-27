import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { isActiveLocale } from "@/internalization/localications";
import { getDictionary } from "@/internalization/dictionaries/inventory/dictionary";
import { PermissionGate } from "@/app/[lang]/(panel)/components/PermissionGate";

import { StockList } from "../components/StockList";

type StockPageProps =
  PageProps<"/[lang]/[organizationSlug]/[workspaceSlug]/inventory/stock">;

export const instant = false;

export async function generateMetadata({
  params,
}: StockPageProps): Promise<Metadata> {
  const { lang } = await params;

  if (!isActiveLocale(lang)) return {};

  const dictionary = getDictionary(lang);

  return { title: dictionary.stock.title };
}

export default async function StockPage({ params }: StockPageProps) {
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
          <StockList dictionary={dictionary.stock} />
        </Suspense>
      </PermissionGate>
    </div>
  );
}
