import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { isActiveLocale } from "@/internalization/localications";
import { getDictionary } from "@/internalization/dictionaries/floor/dictionary";
import { PermissionGate } from "@/app/[lang]/(panel)/components/PermissionGate";

import { TablesList } from "../components/TablesList";

type TablesPageProps =
  PageProps<"/[lang]/[organizationSlug]/[workspaceSlug]/floor/tables">;

export const instant = false;

export async function generateMetadata({
  params,
}: TablesPageProps): Promise<Metadata> {
  const { lang } = await params;

  if (!isActiveLocale(lang)) return {};

  const dictionary = getDictionary(lang);

  return { title: dictionary.tables.title };
}

export default async function TablesPage({ params }: TablesPageProps) {
  const { lang } = await params;

  if (!isActiveLocale(lang)) notFound();

  // The floor dictionary is loaded server-side and handed to the client
  // component as a plain prop — loaders are server-only, so the namespace
  // never leaks into the client bundle.
  const dictionary = getDictionary(lang);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 p-4">
      <PermissionGate permission="floor:read">
        <Suspense fallback={null}>
          <TablesList dictionary={dictionary.tables} />
        </Suspense>
      </PermissionGate>
    </div>
  );
}
