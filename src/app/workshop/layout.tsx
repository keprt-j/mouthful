import type { Metadata } from "next";
import { pageMeta } from "@/lib/pageMeta";

export const metadata: Metadata = pageMeta({
  title: "Workshop",
  text: "Find Clips and Packs other people made, and add them to My Clips.",
  path: "/workshop",
});

export default function WorkshopLayout({ children }: { children: React.ReactNode }) {
  return children;
}
