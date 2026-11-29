import { notFound } from "next/navigation";

import { AppVersion } from "@/components/app-version";
import { isActiveLocale } from "@/internalization/localications";

export default async function Home({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;

  if (!isActiveLocale(lang)) notFound();

  return (
    <>
      <main className="flex flex-1 flex-col items-center justify-center">
        <h1 className="text-2xl font-semibold">خانه</h1>
      </main>
      <footer className="flex justify-center pb-4">
        <AppVersion />
      </footer>
    </>
  );
}
