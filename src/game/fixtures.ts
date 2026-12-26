import type { Clip } from "./types";

/** Two Roles, four lines, alternating A B A B. */
export const testClip: Clip = {
  id: "clip-test",
  title: "Test Scene",
  durationMs: 12000,
  videoUrl: "/clips/clip-test/video.mp4",
  backing: { kind: "duck" },
  roles: [
    { id: "a", name: "Ada", color: "#f59e0b" },
    { id: "b", name: "Bo", color: "#38bdf8" },
  ],
  lines: [
    { id: "l1", roleId: "a", startMs: 0, endMs: 2000, text: "Hello?" },
    { id: "l2", roleId: "b", startMs: 2500, endMs: 4500, text: "Hi there." },
    { id: "l3", roleId: "a", startMs: 5000, endMs: 7000, text: "Who are you?" },
    { id: "l4", roleId: "b", startMs: 7500, endMs: 9500, text: "A friend." },
  ],
};
