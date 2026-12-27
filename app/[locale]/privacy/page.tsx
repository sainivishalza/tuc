import LegalText, { legalMetadata } from "@/components/LegalText";
import { locales, type Locale } from "@/lib/i18n";

type Props = { params: Promise<{ locale: Locale }> };

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: Props) {
  return legalMetadata((await params).locale, "privacy");
}

export default async function Page({ params }: Props) {
  return <LegalText locale={(await params).locale} kind="privacy" />;
}
