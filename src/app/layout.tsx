import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Mute Point",
  description: "Dub a scene with your friends. Everyone records, nobody hears, then you watch it together.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
