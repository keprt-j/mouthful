import type { Metadata, Viewport } from "next";
import { Barlow_Condensed, Bodoni_Moda } from "next/font/google";
import { PageMoves } from "@/components/PageMoves";
import { Providers } from "@/components/ui/Providers";
import { pageMeta, SITE_NAME, SITE_URL } from "@/lib/pageMeta";
import "./tokens.css";
import "./globals.css";

const display = Bodoni_Moda({ subsets: ["latin"], style: ["normal", "italic"], variable: "--font-display" });
const ui = Barlow_Condensed({ subsets: ["latin"], weight: ["500", "600"], variable: "--font-ui" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  ...pageMeta({}),
  applicationName: SITE_NAME,
  category: "games",
  keywords: ["dubbing game", "party game", "voice acting", "browser game", "play with friends"],
  appleWebApp: { capable: true, title: SITE_NAME, statusBarStyle: "black" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#080706",
  colorScheme: "dark",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // The script marks <html> before React starts, so React must not complain about it.
    <html lang="en" suppressHydrationWarning>
      <head>
        <PageMoves />
      </head>
      <body className={`${display.variable} ${ui.variable}`}>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
