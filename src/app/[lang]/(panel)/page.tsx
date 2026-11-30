import { notFound } from "next/navigation";

import { isActiveLocale } from "@/internalization/localications";

export default async function Home({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;

  if (!isActiveLocale(lang)) notFound();

  return <></>;
}
