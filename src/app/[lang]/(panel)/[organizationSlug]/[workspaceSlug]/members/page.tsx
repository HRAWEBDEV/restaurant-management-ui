import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { isActiveLocale } from "@/internalization/localications";
import { getDictionary } from "@/internalization/dictionaries/meta/dictionary";
import { OrganizationMembersTable } from "@/app/[lang]/(panel)/organizations/components/OrganizationMembersTable";

type MembersPageProps =
  PageProps<"/[lang]/[organizationSlug]/[workspaceSlug]/members">;

export const instant = false;

export async function generateMetadata({
  params,
}: MembersPageProps): Promise<Metadata> {
  const { lang } = await params;

  if (!isActiveLocale(lang)) return {};

  const dictionary = getDictionary(lang);

  return { title: dictionary.pages.members };
}

export default async function MembersPage({ params }: MembersPageProps) {
  const { lang } = await params;

  if (!isActiveLocale(lang)) notFound();

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 p-4">
      <Suspense fallback={null}>
        <OrganizationMembersTable />
      </Suspense>
    </div>
  );
}
