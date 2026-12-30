import type { Metadata } from "next";
import { pageMeta } from "@/lib/pageMeta";
import { cleanRoomCode } from "@/lib/roomCode";

export async function generateMetadata({ params }: { params: Promise<{ code: string }> }): Promise<Metadata> {
  const code = cleanRoomCode((await params).code);
  return pageMeta({ title: `Join Room ${code}`, text: "You are invited to a Mouthful Room. Open this on your phone to voice a scene with your friends.", hidden: true });
}

export default function PlayLayout({ children }: { children: React.ReactNode }) {
  return children;
}
