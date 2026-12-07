import { notFound } from "next/navigation";

import { isActiveLocale } from "@/internalization/localications";
import { WorkspaceList } from "@/app/[lang]/(panel)/workspaces/components/WorkspaceList";

export default async function WorkspacesPage({
  params,
}: PageProps<"/[lang]/[organizationSlug]/[workspaceSlug]/workspaces">) {
  const { lang } = await params;

  if (!isActiveLocale(lang)) notFound();

  return (
    <main className="flex flex-col gap-4 p-4 md:p-6">
      <WorkspaceList />
    </main>
  );
}
