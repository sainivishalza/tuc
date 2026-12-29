import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { Inter, Poppins, Playfair_Display, Public_Sans, Fraunces, IBM_Plex_Sans } from "next/font/google";
import AnalyticsProvider from "@/components/AnalyticsProvider";
import { getSiteTheme } from "@/lib/actions/theme";
import type { FontChoice, TextScale, CornerStyle } from "@/lib/supabase/types";
import { textDirection } from "@/lib/i18n";
import "@/app/globals.css";

// Only one of inter/poppins/playfair is ever active at a time (the
// admin's font_choice pick, applied via --font-selected below) but
// next/font requires each font to be instantiated at module scope, so we
// can't know here which one that'll be. Preloading all three would fetch
// every candidate on every page load; preload: false lets the browser
// fetch only the one the rendered CSS actually calls for, discovered
// during stylesheet parsing instead of eagerly ahead of it.
const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
  preload: false,
});

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-poppins",
  display: "swap",
  preload: false,
});

const playfair = Playfair_Display({
  subsets: ["latin"],
  variable: "--font-playfair",
  display: "swap",
  preload: false,
});

// Institutional, refined grotesk — the default body face for the
// editorial/corporate redesign (deliberately not Inter/Roboto/Arial).
const publicSans = Public_Sans({
  subsets: ["latin"],
  variable: "--font-publicsans",
  display: "swap",
  preload: false,
});

// Used unconditionally for .font-display headings on every page (not
// admin-configurable — see the comment on --font-display below), so this
// one is worth preloading. A soft-contrast editorial serif with real
// character, replacing the previous geometric-sans display face as part
// of the editorial/corporate redesign — headlines, pull quotes, and big
// stat figures all read as "trade publication," not "SaaS app."
const fraunces = Fraunces({
  subsets: ["latin"],
  weight: ["600", "700", "900"],
  style: ["normal", "italic"],
  variable: "--font-fraunces",
  display: "swap",
});

// Admin-only display face — see .font-admin-display in globals.css. Never
// rendered on the public site, so it shouldn't preload there either.
const plex = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-plex",
  display: "swap",
  preload: false,
});

const FONT_VAR_BY_CHOICE: Record<FontChoice, string> = {
  inter: "var(--font-inter)",
  poppins: "var(--font-poppins)",
  playfair: "var(--font-playfair)",
  publicsans: "var(--font-publicsans)",
};

const TEXT_SCALE_VALUE: Record<TextScale, number> = {
  small: 0.925,
  medium: 1,
  large: 1.075,
};

const CORNER_RADIUS_VALUE: Record<CornerStyle, { lg: string; xl: string; xl2: string; xl3: string }> = {
  sharp: { lg: "0.125rem", xl: "0.25rem", xl2: "0.375rem", xl3: "0.5rem" },
  rounded: { lg: "0.5rem", xl: "0.75rem", xl2: "1rem", xl3: "1.5rem" },
  soft: { lg: "1rem", xl: "1.25rem", xl2: "1.75rem", xl3: "2.25rem" },
};

export const rootViewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export const rootMetadata: Metadata = {
  metadataBase: new URL("https://theuniquechoice.com"),
  title: "The Unique Choice",
  description:
    "Sourcing, inspection, and door-to-door shipping from China & Hong Kong.",
};

/** The <html> of every page. Each top folder's layout passes its own language, so it is right in the server's HTML. */
export default async function RootShell({
  lang,
  children,
}: Readonly<{
  lang: string;
  children: React.ReactNode;
}>) {
  const theme = await getSiteTheme();

  // Injected as a plain :root override rather than passed through Tailwind
  // classes, so admin-picked colors/font/size apply everywhere those CSS
  // variables are already used (buttons, nav, headings) with no per-
  // component changes and no risk of breaking the static-generated pages —
  // this is cached (see lib/actions/theme.ts) and only recomputed when an
  // admin actually saves new settings.
  const radius = CORNER_RADIUS_VALUE[theme.corner_style];
  const themeStyle = `:root {
    --brand-navy: ${theme.primary_color};
    --accent: ${theme.accent_color};
    --brand-blue: ${theme.secondary_color};
    --surface: ${theme.surface_color};
    --background: ${theme.background_color};
    --foreground: ${theme.text_color};
    --muted: ${theme.muted_color};
    --font-selected: ${FONT_VAR_BY_CHOICE[theme.font_choice]};
    --text-scale: ${TEXT_SCALE_VALUE[theme.text_scale]};
    --corner-radius-lg: ${radius.lg};
    --corner-radius-xl: ${radius.xl};
    --corner-radius-2xl: ${radius.xl2};
    --corner-radius-3xl: ${radius.xl3};
  }
  ${
    !theme.tinted_sections
      ? `.section-tint-blue, .section-tint-amber { background: var(--surface-2); }
  .gradient-hero-light { background: var(--background); }`
      : ""
  }`;

  return (
    <html
      lang={lang}
      dir={textDirection(lang)}
      className={`${inter.variable} ${poppins.variable} ${playfair.variable} ${publicSans.variable} ${fraunces.variable} ${plex.variable}`}
    >
      <head>
        <style dangerouslySetInnerHTML={{ __html: themeStyle }} />
      </head>
      <body className="antialiased">
        <AnalyticsProvider />
        <a href="#main" className="skip-link">{{ en: "Skip to content", ar: "انتقل إلى المحتوى", hi: "मुख्य सामग्री पर जाएँ", ru: "Перейти к содержимому", zh: "跳到正文" }[String(lang)] ?? "Skip to content"}</a>
        {children}
        {/*
          Plausible Analytics — GDPR-friendly, no cookies, no personal data.
          https://plausible.io
        */}
        <Script
          defer
          data-domain="theuniquechoice.com"
          src="https://plausible.io/js/script.js"
        />
      </body>
    </html>
  );
}
