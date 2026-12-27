import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { isActiveLocale } from "@/internalization/localications";
import { getDictionary } from "@/internalization/dictionaries/dining-view/dictionary";
import { PermissionGate } from "@/app/[lang]/(panel)/components/PermissionGate";

import DiningViewProvider from "./services/control/DiningViewProvider";

type DiningViewPageProps =
  PageProps<"/[lang]/[organizationSlug]/[workspaceSlug]/dining-view">;

export const instant = false;

export async function generateMetadata({
  params,
}: DiningViewPageProps): Promise<Metadata> {
  const { lang } = await params;

  if (!isActiveLocale(lang)) return {};

  const dictionary = getDictionary(lang);

  return { title: dictionary.title };
}

export default async function DiningViewPage({ params }: DiningViewPageProps) {
  const { lang } = await params;

  if (!isActiveLocale(lang)) notFound();

  // The dining-view dictionary is loaded server-side and handed to the
  // client provider as a plain prop — loaders are server-only, so the
  // namespace never leaks into the client bundle.
  const dictionary = getDictionary(lang);

  return (
    <PermissionGate permission="floor:read">
      <Suspense fallback={null}>
        <DiningViewProvider dictionary={dictionary} />
      </Suspense>
    </PermissionGate>
  );
}
