import type { Metadata } from "next";
import { routing } from "@/i18n/routing";

function localizePath(path: string, locale: string) {
  return locale === routing.defaultLocale ? path : `/${locale}${path}`;
}

function languageAlternates(path: string) {
  return Object.fromEntries([...routing.locales.map((locale) => [locale, localizePath(path, locale)]), ["x-default", localizePath(path, routing.defaultLocale)]]);
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const canonical = localizePath("/copyright", locale);
  return {
    title: { absolute: "Copyright | Vaporetto Meaning" },
    description: "Read the ownership notice for game content and related media, this wiki's unofficial status, and how to raise a rights concern.",
    alternates: {
      canonical,
      languages: languageAlternates("/copyright"),
    },
  };
}

import { LegalPage } from "@/components/legal-page";

export default function CopyrightPage() {
  return (
    <LegalPage title="Copyright">
      <p>Vaporetto is a generic Italian word for Venice's waterbus. This independent reference site is not affiliated with or endorsed by ACTV or the City of Venice.</p>
      <p>This site is a non-official implementation for educational and reference purposes.</p>
      <p>If you own rights to content displayed here and have a concern, please contact the site operator for review.</p>
    </LegalPage>
  );
}
