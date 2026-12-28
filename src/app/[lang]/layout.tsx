import type { Metadata } from "next";
import type { CSSProperties } from "react";
import { Geist_Mono } from "next/font/google";
import localFont from "next/font/local";
import "../globals.css";
import { cn } from "@/lib/utils";
import {
  defaultLocale,
  isLocale,
  localeNames,
  locales,
} from "@/internalization/localications";
import { LocaleProvider } from "@/internalization/LocaleProvider";
import { getDictionary } from "@/internalization/dictionaries/meta/dictionary";
import { getDictionary as getActivityDictionary } from "@/internalization/dictionaries/activity/dictionary";
import { getDictionary as getSharedDictionary } from "@/internalization/dictionaries/shared/dictionary";
import { getDictionary as getSettingsDictionary } from "@/internalization/dictionaries/settings/dictionary";
import { getDictionary as getShortcutsDictionary } from "@/internalization/dictionaries/shortcuts/dictionary";
import { DictionaryProvider } from "@/services/DictionaryProvider";
import { ReactQueryProvider } from "@/services/react-query-provider";
import { AuthBroadcastProvider } from "@/services/AuthBroadcastProvider";
import { ShortcutsProvider } from "@/services/shortcuts/ShortcutsProvider";
import { DirectionProvider } from "@/components/ui/direction";
import { ThemeProvider } from "@/components/ui/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import { AppearanceProvider } from "@/app/[lang]/(panel)/settings/services/AppearanceProvider";

const iranSans = localFont({
  src: [
    {
      path: "../../../public/fonts/fa/sans/IRANSansWebFaNum-UltraLight.woff2",
      weight: "200",
      style: "normal",
    },
    {
      path: "../../../public/fonts/fa/sans/IRANSansWebFaNum-Light.woff2",
      weight: "300",
      style: "normal",
    },
    {
      path: "../../../public/fonts/fa/sans/IRANSansWebFaNum.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "../../../public/fonts/fa/sans/IRANSansWebFaNum-Medium.woff2",
      weight: "500",
      style: "normal",
    },
    {
      path: "../../../public/fonts/fa/sans/IRANSansWebFaNum-Bold.woff2",
      weight: "700",
      style: "normal",
    },
    {
      path: "../../../public/fonts/fa/sans/IRANSansWebFaNum-Black.woff2",
      weight: "900",
      style: "normal",
    },
  ],
  variable: "--font-iran-sans",
});

const roboto = localFont({
  src: "../../../public/fonts/en/roboto/Roboto-VariableFont_wdth,wght.ttf",
  weight: "100 900",
  variable: "--font-roboto",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export async function generateStaticParams() {
  return locales
    .filter((locale) => localeNames[locale].active)
    .map((lang) => ({ lang }));
}

export const metadata: Metadata = {
  title: "Restaurant Management",
  description: "Restaurant management dashboard",
};

export default async function RootLayout({
  children,
  params,
}: LayoutProps<"/[lang]">) {
  const { lang } = await params;

  const locale = isLocale(lang) ? lang : defaultLocale;
  const { dir } = localeNames[locale];

  const metaDictionary = getDictionary(locale);
  const activityDictionary = getActivityDictionary(locale);
  const sharedDictionary = getSharedDictionary(locale);
  const settingsDictionary = getSettingsDictionary(locale);
  const shortcutsDictionary = getShortcutsDictionary(locale);

  return (
    <html
      lang={locale}
      suppressHydrationWarning
      dir={dir}
      style={{ "--font-sans": lang === "fa" ? "var(--font-iran-sans)" : "var(--font-roboto)" } as CSSProperties}
      className={cn(
        "h-full",
        "antialiased",
        "font-sans",
        geistMono.variable,
        iranSans.variable,
        roboto.variable
      )}
    >
      <body className="min-h-full flex flex-col">
        <ReactQueryProvider>
          <ThemeProvider
            attribute="class"
            defaultTheme="system"
            enableSystem
            disableTransitionOnChange
          >
            <AppearanceProvider>
              <ShortcutsProvider>
                <DirectionProvider direction={dir}>
                  <LocaleProvider locale={locale}>
                    <DictionaryProvider
                      activity={activityDictionary}
                      meta={metaDictionary}
                      shared={sharedDictionary}
                      settings={settingsDictionary}
                      shortcuts={shortcutsDictionary}
                    >
                      <AuthBroadcastProvider>
                        {children}
                      </AuthBroadcastProvider>
                    </DictionaryProvider>
                  </LocaleProvider>
                </DirectionProvider>
              </ShortcutsProvider>
            </AppearanceProvider>
            <Toaster richColors />
          </ThemeProvider>
        </ReactQueryProvider>
      </body>
    </html>
  );
}
