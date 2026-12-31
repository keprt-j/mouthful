import type { Metadata } from "next";
import { pageMeta } from "@/lib/pageMeta";

export const metadata: Metadata = pageMeta({ title: "Review reports", path: "/workshop/review", hidden: true });

export default function ReviewLayout({ children }: { children: React.ReactNode }) {
  return children;
}
