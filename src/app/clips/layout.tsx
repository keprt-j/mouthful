import type { Metadata } from "next";
import { pageMeta } from "@/lib/pageMeta";

export const metadata: Metadata = pageMeta({ title: "My Clips", text: "Turn a video you have, or a YouTube link, into a Clip your friends can dub.", path: "/clips" });

export default function ClipsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
