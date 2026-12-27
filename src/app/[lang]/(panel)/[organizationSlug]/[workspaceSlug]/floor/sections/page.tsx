import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { isActiveLocale } from "@/internalization/localications";
import { getDictionary } from "@/internalization/dictionaries/floor/dictionary";
import { PermissionGate } from "@/app/[lang]/(panel)/components/PermissionGate";

import { SectionsList } from "../components/SectionsList";

type SectionsPageProps =
  PageProps<"/[lang]/[organizationSlug]/[workspaceSlug]/floor/sections">;

export const instant = false;

export async function generateMetadata({
  params,
}: SectionsPageProps): Promise<Metadata> {
  const { lang } = await params;

  if (!isActiveLocale(lang)) return {};

  const dictionary = getDictionary(lang);

  return { title: dictionary.sections.title };
}

export default async function SectionsPage({ params }: SectionsPageProps) {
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
          <SectionsList dictionary={dictionary.sections} />
        </Suspense>
      </PermissionGate>
    </div>
  );
}
