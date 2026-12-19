import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { isActiveLocale } from "@/internalization/localications";
import { getDictionary } from "@/internalization/dictionaries/meta/dictionary";
import { OrganizationList } from "@/app/[lang]/(panel)/organizations/components/OrganizationList";

type OrganizationsPageProps = PageProps<"/[lang]/[organizationSlug]/[workspaceSlug]/organizations">;

export const instant = false;

export async function generateMetadata({
  params,
}: OrganizationsPageProps): Promise<Metadata> {
  const { lang } = await params;

  if (!isActiveLocale(lang)) return {};

  const dictionary = getDictionary(lang);

  return { title: dictionary.pages.organizations };
}

export default async function OrganizationsPage({
  params,
}: OrganizationsPageProps) {
  const { lang } = await params;

  if (!isActiveLocale(lang)) notFound();

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 p-4 md:p-6">
      <OrganizationList />
    </div>
  );
}
