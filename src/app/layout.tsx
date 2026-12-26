import type { Metadata, Viewport } from "next";
import "./globals.css";

const title = "Mute Point";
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
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
