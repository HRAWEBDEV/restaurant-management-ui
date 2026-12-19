import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { isActiveLocale } from "@/internalization/localications";
import { getDictionary } from "@/internalization/dictionaries/meta/dictionary";
import { WorkspaceList } from "@/app/[lang]/(panel)/workspaces/components/WorkspaceList";

type WorkspacesPageProps =
  PageProps<"/[lang]/[organizationSlug]/[workspaceSlug]/workspaces">;

export const instant = false;

export async function generateMetadata({
  params,
}: WorkspacesPageProps): Promise<Metadata> {
  const { lang } = await params;

  if (!isActiveLocale(lang)) return {};

  const dictionary = getDictionary(lang);

  return { title: dictionary.pages.workspaces };
}

export default async function WorkspacesPage({ params }: WorkspacesPageProps) {
  const { lang } = await params;

  if (!isActiveLocale(lang)) notFound();

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 p-4 md:p-6">
      <Suspense fallback={null}>
        <WorkspaceList />
      </Suspense>
    </div>
  );
}
