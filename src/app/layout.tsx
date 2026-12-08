import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Noto_Sans_Georgian } from "next/font/google";
import { SITE_URL } from "@/lib/site";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Geist has no Georgian glyphs, so Georgian text falls through to this font.
const notoGeorgian = Noto_Sans_Georgian({
  variable: "--font-georgian",
  subsets: ["georgian"],
  weight: ["400", "500", "600", "700", "800", "900"],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: "aizide.ge",
  title: { default: "აიზიდე · aizide.ge · რეგიონი vs რეგიონი", template: "%s · აიზიდე · aizide.ge" },
  description:
    "აიზიდე (aizide.ge, aizidege): გააკეთე აჯიმანია, კამერა დაითვლის და ქულა შენს რეგიონს მიემატება. იბრძოლე შენი რეგიონისთვის!",
  openGraph: { type: "website", siteName: "aizide.ge", locale: "ka_GE" },
  twitter: { card: "summary_large_image" },
  verification: { google: ["Br20eQMuypDSWtwmi6cfPUdvFlanmouGY1r0TaHtG8I", "EYhiT64KAZmpjZw0dfmygO-2b1pOXb-IesdfJmG9hCM"] }, // Google Search Console
};

export const viewport: Viewport = {
  themeColor: "#08080c",
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="ka"
      className={`${geistSans.variable} ${geistMono.variable} ${notoGeorgian.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
