import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { isActiveLocale } from "@/internalization/localications";
import { getDictionary } from "@/internalization/dictionaries/reservations/dictionary";
import { PermissionGate } from "@/app/[lang]/(panel)/components/PermissionGate";

import { ReservationsList } from "./components/ReservationsList";

type ReservationsPageProps =
  PageProps<"/[lang]/[organizationSlug]/[workspaceSlug]/reservations">;

export const instant = false;

export async function generateMetadata({
  params,
}: ReservationsPageProps): Promise<Metadata> {
  const { lang } = await params;

  if (!isActiveLocale(lang)) return {};

  const dictionary = getDictionary(lang);

  return { title: dictionary.title };
}

export default async function ReservationsPage({
  params,
}: ReservationsPageProps) {
  const { lang } = await params;

  if (!isActiveLocale(lang)) notFound();

  // The reservations dictionary is loaded server-side and handed to the
  // client component as a plain prop — loaders are server-only, so the
  // namespace never leaks into the client bundle.
  const dictionary = getDictionary(lang);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 p-4">
      <PermissionGate permission="floor:read">
        <Suspense fallback={null}>
          <ReservationsList dictionary={dictionary} />
        </Suspense>
      </PermissionGate>
    </div>
  );
}
