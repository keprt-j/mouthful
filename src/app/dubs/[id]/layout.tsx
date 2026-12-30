import type { Metadata } from "next";
import { pageMeta } from "@/lib/pageMeta";

export const metadata: Metadata = pageMeta({ title: "Dub", text: "A kept Dub. Only the people who kept it can open it.", hidden: true });

export default function DubLayout({ children }: { children: React.ReactNode }) {
  return children;
}
