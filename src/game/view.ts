import type { Room, Take } from "./types";

function hideTakeUrls(takes: Room["takes"]): Room["takes"] {
  const hidden: Room["takes"] = {};
  for (const [playerId, byLine] of Object.entries(takes)) {
    hidden[playerId] = {};
    for (const [lineId, take] of Object.entries(byLine)) {
      hidden[playerId][lineId] = { ...take, url: "" };
    }
  }
  return hidden;
}

function hideLastDub(lastDub: Room["lastDub"]): Room["lastDub"] {
  if (!lastDub) return null;
  return { ...lastDub, takes: lastDub.takes.map((take) => ({ ...take, url: "" })) };
}

/** Room state sent to clients. Take URLs stay hidden until the Dub can play. */
export function roomForViewer(room: Room): Room {
  if (room.phase === "watch" || room.phase === "cheer" || room.phase === "lobby" || room.phase === "closed") {
    return room;
  }
  return { ...room, takes: hideTakeUrls(room.takes), lastDub: hideLastDub(room.lastDub) };
}

export function takesAreHidden(takes: Take[] | Record<string, Take>): boolean {
  const list = Array.isArray(takes) ? takes : Object.values(takes);
  return list.some((t) => !t.url);
}
