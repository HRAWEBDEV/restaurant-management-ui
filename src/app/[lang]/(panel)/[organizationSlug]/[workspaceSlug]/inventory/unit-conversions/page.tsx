import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { isActiveLocale } from "@/internalization/localications";
import { getDictionary } from "@/internalization/dictionaries/inventory/dictionary";
import { PermissionGate } from "@/app/[lang]/(panel)/components/PermissionGate";

import { ConversionsList } from "../components/ConversionsList";

type ConversionsPageProps =
  PageProps<"/[lang]/[organizationSlug]/[workspaceSlug]/inventory/unit-conversions">;

export const instant = false;

export async function generateMetadata({
  params,
}: ConversionsPageProps): Promise<Metadata> {
  const { lang } = await params;

  if (!isActiveLocale(lang)) return {};

  const dictionary = getDictionary(lang);

  return { title: dictionary.conversions.title };
}

export default async function ConversionsPage({
  params,
}: ConversionsPageProps) {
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
          <ConversionsList dictionary={dictionary.conversions} />
        </Suspense>
      </PermissionGate>
    </div>
  );
}
