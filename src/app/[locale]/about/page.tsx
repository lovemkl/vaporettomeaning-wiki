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
  const canonical = localizePath("/about", locale);
  return {
    title: { absolute: "About | Vaporetto Meaning" },
    description: "Learn about this independent fan wiki, its community contributors, and its informational game guides.",
    alternates: {
      canonical,
      languages: languageAlternates("/about"),
    },
  };
}

import { LegalPage } from "@/components/legal-page";

export default function AboutPage() {
  return (
    <LegalPage title="About">
      <p>Vaporetto Meaning is an independent reference site explaining Venice's waterbus — the definition, etymology, history, routes, tickets and practical riding guides, written for clarity and updated as the system evolves.</p>
      <p>From the word to the waterbus, this site covers the vaporetto meaning from every angle so every visitor's first ride goes smoothly.</p>
    </LegalPage>
  );
}
