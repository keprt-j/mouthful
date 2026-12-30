import type { Metadata } from "next";
import { pageMeta } from "@/lib/pageMeta";
import { cleanRoomCode } from "@/lib/roomCode";

export async function generateMetadata({ params }: { params: Promise<{ code: string }> }): Promise<Metadata> {
  const code = cleanRoomCode((await params).code);
  return pageMeta({ title: `Room ${code}, Host Screen`, text: "The Host Screen for a Mouthful Room. Open it on the screen everyone can see.", hidden: true });
}

export default function ScreenLayout({ children }: { children: React.ReactNode }) {
  return children;
}
