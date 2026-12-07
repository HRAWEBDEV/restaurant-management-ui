import { notFound } from "next/navigation";

import { isActiveLocale } from "@/internalization/localications";
import { OrganizationList } from "@/app/[lang]/(panel)/organizations/components/OrganizationList";

export default async function OrganizationsPage({
  params,
}: PageProps<"/[lang]/[organizationSlug]/[workspaceSlug]/organizations">) {
  const { lang } = await params;

  if (!isActiveLocale(lang)) notFound();

  return (
    <main className="flex flex-col gap-4 p-4 md:p-6">
      <OrganizationList />
    </main>
  );
}
