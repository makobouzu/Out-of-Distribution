import type { Metadata, Viewport } from "next";
import { BIZ_UDGothic, Courier_Prime } from "next/font/google";
import { SITE_DESCRIPTION, SITE_TITLE } from "@/lib/i18n";
import "./globals.css";

// A monochrome workstation screen: one typewriter-style monospace (Courier Prime) and, for Japanese, BIZ UDGothic.
// Self-hosted at build time by next/font.
const mono = Courier_Prime({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-mono", display: "swap" });
const ja = BIZ_UDGothic({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-ja", display: "swap", preload: false });

// the public address of the work (used for absolute OGP and canonical URLs)
const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://out-of-distribution-jp.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: SITE_TITLE,
  description: SITE_DESCRIPTION,
  applicationName: SITE_TITLE,
  authors: [{ name: "makobouzu (Makoto Amano)", url: "https://www.mako-bouzu.com" }],
  creator: "makobouzu (Makoto Amano)",
  publisher: "makobouzu (Makoto Amano)",
  keywords: ["image generation", "generative AI", "out of distribution", "media art", "web art", "makobouzu", "Makoto Amano"],
  category: "art",
  alternates: { canonical: "/" },
  robots: { index: true, follow: true },
  openGraph: {
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    url: "/",
    type: "website",
    siteName: SITE_TITLE,
    locale: "en_US",
    alternateLocale: ["ja_JP"],
  },
  twitter: { card: "summary_large_image", title: SITE_TITLE, description: SITE_DESCRIPTION },
  appleWebApp: { capable: true, title: SITE_TITLE, statusBarStyle: "default" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: "#ffffff",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // translate="no" and the notranslate meta: the work has its own English / Japanese switch.
    // A browser translator (Chrome's Google Translate) rewrites the page's text nodes behind React's back,
    // which mistranslated the orders and verdicts and left buttons that no longer worked.
    <html lang="en" translate="no" className={`notranslate ${mono.variable} ${ja.variable}`}>
      <head>
        <meta name="google" content="notranslate" />
      </head>
      <body>{children}</body>
    </html>
  );
}
