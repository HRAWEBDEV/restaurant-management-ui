import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { isActiveLocale } from "@/internalization/localications";
import { getDictionary } from "@/internalization/dictionaries/meta/dictionary";
import { WorkspaceMembersTable } from "@/app/[lang]/(panel)/workspaces/components/WorkspaceMembersTable";

type WorkspaceMembersPageProps =
  PageProps<"/[lang]/[organizationSlug]/[workspaceSlug]/workspace-members">;

export const instant = false;

export async function generateMetadata({
  params,
}: WorkspaceMembersPageProps): Promise<Metadata> {
  const { lang } = await params;

  if (!isActiveLocale(lang)) return {};

  const dictionary = getDictionary(lang);

  return { title: dictionary.pages.workspaceMembers };
}

export default async function WorkspaceMembersPage({
  params,
}: WorkspaceMembersPageProps) {
  const { lang } = await params;

  if (!isActiveLocale(lang)) notFound();

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 p-4">
      <Suspense fallback={null}>
        <WorkspaceMembersTable />
      </Suspense>
    </div>
  );
}
