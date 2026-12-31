import type { Metadata } from "next";
import { pageMeta } from "@/lib/pageMeta";

export const metadata: Metadata = pageMeta({ title: "Contact", text: "Send the people who run Mouthful a private message.", path: "/contact" });

export default function ContactLayout({ children }: { children: React.ReactNode }) {
  return children;
}
