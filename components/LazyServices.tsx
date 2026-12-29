"use client";

import dynamic from "next/dynamic";
import type { Dictionary, Locale } from "@/lib/i18n";

const Services = dynamic(() => import("./Services"), {
  ssr: false,
  loading: () => null,
});

export default function LazyServices({ dict, locale }: { dict: Dictionary; locale: Locale }) {
  return <Services dict={dict} locale={locale} />;
}
