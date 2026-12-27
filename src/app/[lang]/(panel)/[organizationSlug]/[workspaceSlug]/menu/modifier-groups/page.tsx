import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { isActiveLocale } from "@/internalization/localications";
import { getDictionary } from "@/internalization/dictionaries/menu/dictionary";
import { PermissionGate } from "@/app/[lang]/(panel)/components/PermissionGate";

import { ModifierGroupsList } from "../components/ModifierGroupsList";

type ModifierGroupsPageProps =
  PageProps<"/[lang]/[organizationSlug]/[workspaceSlug]/menu/modifier-groups">;

export const instant = false;

export async function generateMetadata({
  params,
}: ModifierGroupsPageProps): Promise<Metadata> {
  const { lang } = await params;

  if (!isActiveLocale(lang)) return {};

  const dictionary = getDictionary(lang);

  return { title: dictionary.modifierGroups.title };
}

export default async function ModifierGroupsPage({
  params,
}: ModifierGroupsPageProps) {
  const { lang } = await params;

  if (!isActiveLocale(lang)) notFound();

  // The menu dictionary is loaded server-side and handed to the client
  // component as a plain prop — loaders are server-only, so the namespace
  // never leaks into the client bundle.
  const dictionary = getDictionary(lang);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 p-4">
      <PermissionGate permission="catalog:read">
        <Suspense fallback={null}>
          <ModifierGroupsList dictionary={dictionary.modifierGroups} />
        </Suspense>
      </PermissionGate>
    </div>
  );
}
