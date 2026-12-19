import type { Metadata, Viewport } from "next";
import { BIZ_UDGothic, Courier_Prime } from "next/font/google";
import { SITE_DESCRIPTION, SITE_TITLE } from "@/lib/i18n";
import "./globals.css";

// A monochrome workstation screen: one typewriter-style monospace (Courier Prime) and, for Japanese, BIZ UDGothic.
// Self-hosted at build time by next/font.
const mono = Courier_Prime({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-mono", display: "swap" });
const ja = BIZ_UDGothic({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-ja", display: "swap", preload: false });

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: SITE_TITLE,
  description: SITE_DESCRIPTION,
  alternates: { canonical: "/" },
  openGraph: { title: SITE_TITLE, description: SITE_DESCRIPTION, url: "/", type: "website", siteName: SITE_TITLE, locale: "en_US" },
  twitter: { card: "summary_large_image", title: SITE_TITLE, description: SITE_DESCRIPTION },
  appleWebApp: { capable: true, title: SITE_TITLE, statusBarStyle: "default" },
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
    <html lang="en" className={`${mono.variable} ${ja.variable}`}>
      <body>{children}</body>
    </html>
  );
}
