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
  const canonical = localizePath("/terms-of-service", locale);
  return {
    title: { absolute: "Terms of Service | Vaporetto Meaning" },
    description: "Review the terms for using this independent fan wiki, verifying game information, and avoiding misuse or unauthorized access.",
    alternates: {
      canonical,
      languages: languageAlternates("/terms-of-service"),
    },
  };
}

import { LegalPage } from "@/components/legal-page";

export default function TermsOfServicePage() {
  return (
    <LegalPage title="Terms of Service">
      <p>This site is an independent reference hub. Content is provided for informational purposes only.</p>
      <p>Prices, schedules and transport details change as the ACTV system evolves. Always verify with official ACTV channels for the latest.</p>
      <p>By using this site, you agree not to misuse it or present it as an official transport service.</p>
    </LegalPage>
  );
}
