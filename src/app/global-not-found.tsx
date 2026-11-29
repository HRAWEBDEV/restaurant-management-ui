import type { Metadata } from "next";
import "./globals.css";
import { getDictionary } from "@/internalization/dictionaries/meta/dictionary";
import { defaultLocale, localeNames } from "@/internalization/localications";

const dictionary = getDictionary(defaultLocale);
const { dir } = localeNames[defaultLocale];

export const metadata: Metadata = {
  title: dictionary.notFound.title,
  description: dictionary.notFound.description,
};

export default function GlobalNotFound() {
  return (
    <html lang={defaultLocale} dir={dir} className="h-full">
      <body className="flex h-full min-h-full flex-col items-center justify-center gap-2">
        <h1 className="text-2xl font-bold">{dictionary.notFound.title}</h1>
        <p className="text-muted-foreground">{dictionary.notFound.description}</p>
      </body>
    </html>
  );
}
