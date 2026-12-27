import type { Metadata, Viewport } from "next";
import { Barlow_Condensed, Bodoni_Moda } from "next/font/google";
import { Providers } from "@/components/ui/Providers";
import "./tokens.css";
import "./globals.css";

const display = Bodoni_Moda({ subsets: ["latin"], style: ["normal", "italic"], variable: "--font-display" });
const ui = Barlow_Condensed({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-ui" });

const title = "Mouthful";
const description = "Hear each line, voice it, then watch the Dub together.";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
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
