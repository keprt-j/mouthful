import type { Metadata, Viewport } from "next";
import { Barlow_Condensed, Bodoni_Moda } from "next/font/google";
import { Providers } from "@/components/ui/Providers";
import "./tokens.css";
import "./globals.css";

const display = Bodoni_Moda({ subsets: ["latin"], style: ["normal", "italic"], variable: "--font-display" });
const ui = Barlow_Condensed({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-ui" });

const title = "Mouthful";
const description = "Hear each line, voice it, then watch the Dub together.";

/** Link previews need a full address. Railway supplies its own; set NEXT_PUBLIC_SITE_URL for a custom domain. */
const site = process.env.NEXT_PUBLIC_SITE_URL ?? (process.env.RAILWAY_PUBLIC_DOMAIN ? `https://${process.env.RAILWAY_PUBLIC_DOMAIN}` : "http://localhost:3000");

export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: { default: title, template: `%s · ${title}` },
  description,
  applicationName: title,
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#080706",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={`${display.variable} ${ui.variable}`}>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
