import { notFound } from "next/navigation";

import { isActiveLocale } from "@/internalization/localications";

export default async function WorkspaceHome({
  params,
}: PageProps<"/[lang]/[organizationSlug]/[workspaceSlug]">) {
  const { lang } = await params;

  if (!isActiveLocale(lang)) notFound();

  return <>test</>;
}
