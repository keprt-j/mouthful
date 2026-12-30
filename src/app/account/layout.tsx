import type { Metadata } from "next";
import { pageMeta } from "@/lib/pageMeta";

export const metadata: Metadata = pageMeta({ title: "Account", text: "Sign in to keep your Clip scripts and your Dubs. You never need an account to play.", path: "/account", hidden: true });

export default function AccountLayout({ children }: { children: React.ReactNode }) {
  return children;
}
