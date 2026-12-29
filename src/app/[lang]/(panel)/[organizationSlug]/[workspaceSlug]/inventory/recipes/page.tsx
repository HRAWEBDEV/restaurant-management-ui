import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { isActiveLocale } from "@/internalization/localications";
import { getDictionary } from "@/internalization/dictionaries/inventory/dictionary";
import { PermissionGate } from "@/app/[lang]/(panel)/components/PermissionGate";

import { RecipesList } from "../components/RecipesList";

type RecipesPageProps =
  PageProps<"/[lang]/[organizationSlug]/[workspaceSlug]/inventory/recipes">;

export const instant = false;

export async function generateMetadata({
  params,
}: RecipesPageProps): Promise<Metadata> {
  const { lang } = await params;

  if (!isActiveLocale(lang)) return {};

  const dictionary = getDictionary(lang);

  return { title: dictionary.recipes.title };
}

export default async function RecipesPage({ params }: RecipesPageProps) {
  const { lang } = await params;

  if (!isActiveLocale(lang)) notFound();

  // The inventory dictionary is loaded server-side and handed to the client
  // component as a plain prop — loaders are server-only, so the namespace
  // never leaks into the client bundle.
  const dictionary = getDictionary(lang);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 p-4">
      <PermissionGate permission="inventory:read">
        <Suspense fallback={null}>
          <RecipesList dictionary={dictionary.recipes} />
        </Suspense>
      </PermissionGate>
    </div>
  );
}
