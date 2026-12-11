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
  const canonical = localizePath("/privacy-policy", locale);
  return {
    title: { absolute: "Privacy Policy | Vaporetto Meaning" },
    description: "Read how this fan wiki handles account privacy, technical analytics, advertising providers, and external services.",
    alternates: {
      canonical,
      languages: languageAlternates("/privacy-policy"),
    },
  };
}

import { LegalPage } from "@/components/legal-page";

export default function PrivacyPolicyPage() {
  return (
    <LegalPage title="Privacy Policy">
      <p>This reference site provides informational guides about the Venice vaporetto. We do not request account credentials, passwords, or private payment information.</p>
      <p>Basic analytics, advertising, and hosting providers may process standard technical information such as device type, browser, approximate region, and visited pages.</p>
      <p>External links may lead to Wikipedia, ACTV, or travel resources. Those services are governed by their own privacy policies.</p>
    </LegalPage>
  );
}
