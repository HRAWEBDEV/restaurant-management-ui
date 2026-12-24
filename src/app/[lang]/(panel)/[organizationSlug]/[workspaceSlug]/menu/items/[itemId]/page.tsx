import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { isActiveLocale } from "@/internalization/localications";
import { getDictionary } from "@/internalization/dictionaries/menu/dictionary";

import { ItemEditor } from "../../components/ItemEditor";

type ItemEditorPageProps =
  PageProps<
    "/[lang]/[organizationSlug]/[workspaceSlug]/menu/items/[itemId]"
  >;

export const instant = false;

export async function generateMetadata({
  params,
}: ItemEditorPageProps): Promise<Metadata> {
  const { lang } = await params;

  if (!isActiveLocale(lang)) return {};

  const dictionary = getDictionary(lang);

  return { title: dictionary.items.editor.tabs.basics };
}

export default async function ItemEditorPage({
  params,
}: ItemEditorPageProps) {
  const { lang, itemId, organizationSlug, workspaceSlug } = await params;

  if (!isActiveLocale(lang)) notFound();

  // The menu dictionary is loaded server-side and handed to the client
  // component as a plain prop — loaders are server-only, so the namespace
  // never leaks into the client bundle.
  const dictionary = getDictionary(lang);

  const itemsPath = `/${lang}/${organizationSlug}/${workspaceSlug}/menu/items`;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 p-4">
      <Suspense fallback={null}>
        <ItemEditor
          itemId={itemId}
          dictionary={dictionary.items}
          itemsPath={itemsPath}
        />
      </Suspense>
    </div>
  );
}
