import { notFound } from "next/navigation";

import { isActiveLocale } from "@/internalization/localications";

export default async function DashboardPage({
  params,
}: PageProps<"/[lang]/dashboard">) {
  const { lang } = await params;

  if (!isActiveLocale(lang)) notFound();

  return (
    <div className="flex flex-1 flex-col gap-4 p-4 pt-0">
      <div className="grid auto-rows-min gap-4 md:grid-cols-3">
        <div className="aspect-video rounded-xl bg-muted/50" />
        <div className="aspect-video rounded-xl bg-muted/50" />
        <div className="aspect-video rounded-xl bg-muted/50" />
      </div>
      <div className="min-h-svh flex-1 rounded-xl bg-muted/50 md:min-h-min" />
    </div>
  );
}
