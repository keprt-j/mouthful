import type { Metadata } from "next";
import { pageMeta } from "@/lib/pageMeta";

export const metadata: Metadata = pageMeta({ title: "Workshop", text: "Find Clips other players made, and share your own.", path: "/workshop" });

export default function WorkshopLayout({ children }: { children: React.ReactNode }) {
  return children;
}
