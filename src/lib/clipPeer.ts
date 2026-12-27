import type { Clip, Room } from "../game/types";
import type { StoredClip } from "./clipLibrary";
import { isYoutubeClipUrl } from "./youtubeClip";

export const SCREEN_ID = "screen";
export const STUN_SERVER = "stun:stun.l.google.com:19302";

const PEER_URL = /^peer:([A-Za-z0-9._-]+)(?::stem)?$/;
const CHUNK = 16 * 1024;

export type ClipSignal =
  | { kind: "offer"; clipId: string; sdp: RTCSessionDescriptionInit }
  | { kind: "answer"; clipId: string; sdp: RTCSessionDescriptionInit }
  | { kind: "ice"; clipId: string; candidate: RTCIceCandidateInit }
  | { kind: "need"; clipId: string }
  | { kind: "resend"; clipId: string }
  | { kind: "have"; clipId: string };

export interface ClipFiles {
  video: Blob;
  stem?: Blob;
}

export function peerVideoUrl(clipId: string): string {
  return `peer:${clipId}`;
}

export function peerStemUrl(clipId: string): string {
  return `peer:${clipId}:stem`;
}

export function isPeerUrl(url: string): boolean {
  return PEER_URL.test(url);
}

export function clipIdFromPeerUrl(url: string): string | null {
  return PEER_URL.exec(url)?.[1] ?? null;
}

export function peerClipFromStored(entry: StoredClip): Clip {
  if (isYoutubeClipUrl(entry.clip.videoUrl) || !entry.video) {
    return { ...entry.clip, roomOnly: true, backing: { kind: "duck" } };
  }
  holdClip(entry.clip.id, { video: entry.video, stem: entry.stem });
  return {
    ...entry.clip,
    videoUrl: peerVideoUrl(entry.clip.id),
    backing: entry.stem ? { kind: "stem", url: peerStemUrl(entry.clip.id) } : { kind: "duck" },
    roomOnly: true,
  };
}

export function concatChunks(chunks: ArrayBuffer[], size: number): ArrayBuffer | null {
  const total = chunks.reduce((n, chunk) => n + chunk.byteLength, 0);
  if (total !== size) return null;
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(new Uint8Array(chunk), offset);
    offset += chunk.byteLength;
  }
  return out.buffer;
}

export function neededClipIds(room: Room): string[] {
  if (room.phase === "closed") return [];
  const ids = new Set<string>();
  for (const clip of [room.clip, room.lastDub?.clip]) {
    if (clip?.sourcePlayerId && isPeerUrl(clip.videoUrl)) ids.add(clip.id);
  }
  return [...ids];
}

const held = new Map<string, ClipFiles>();
const received = new Map<string, ClipFiles>();
const objectUrls = new Map<string, string>();

export function holdClip(clipId: string, files: ClipFiles) {
  held.set(clipId, files);
  revokeClip(clipId);
}

export function filesFor(clipId: string): ClipFiles | null {
  return held.get(clipId) ?? received.get(clipId) ?? null;
}

export function resolveMediaUrl(url: string): string | null {
  if (!isPeerUrl(url)) return url;
  const clipId = clipIdFromPeerUrl(url);
  if (!clipId) return null;
  const files = filesFor(clipId);
  const blob = url.endsWith(":stem") ? files?.stem : files?.video;
  if (!blob) return null;
  const existing = objectUrls.get(url);
  if (existing) return existing;
  const created = URL.createObjectURL(blob);
  objectUrls.set(url, created);
  return created;
}

export function resolveClip(clip: Clip): Clip | null {
  const videoUrl = resolveMediaUrl(clip.videoUrl);
  if (!videoUrl) return null;
  if (clip.backing.kind !== "stem") return { ...clip, videoUrl };
  const stem = resolveMediaUrl(clip.backing.url);
  if (!stem) return null;
  return { ...clip, videoUrl, backing: { kind: "stem", url: stem } };
}

export function dropRoomClips() {
  for (const clipId of [...received.keys()]) received.delete(clipId);
  for (const url of [...objectUrls.keys()]) {
    if (isPeerUrl(url) && !held.has(clipIdFromPeerUrl(url) ?? "")) revokeUrl(url);
  }
}

function revokeClip(clipId: string) {
  revokeUrl(peerVideoUrl(clipId));
  revokeUrl(peerStemUrl(clipId));
}

function revokeUrl(url: string) {
  const existing = objectUrls.get(url);
  if (!existing) return;
  URL.revokeObjectURL(existing);
  objectUrls.delete(url);
}

async function sha256(blob: Blob): Promise<string> {
  const hash = await crypto.subtle.digest("SHA-256", await blob.arrayBuffer());
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function parseSignal(raw: unknown): ClipSignal | null {
  if (!raw || typeof raw !== "object") return null;
  const msg = raw as Record<string, unknown>;
  if (typeof msg.clipId !== "string" || !msg.clipId) return null;
  if (msg.kind === "offer" || msg.kind === "answer") {
    return msg.sdp && typeof msg.sdp === "object" ? { kind: msg.kind, clipId: msg.clipId, sdp: msg.sdp as RTCSessionDescriptionInit } : null;
  }
  if (msg.kind === "ice") {
    return msg.candidate && typeof msg.candidate === "object"
      ? { kind: "ice", clipId: msg.clipId, candidate: msg.candidate as RTCIceCandidateInit }
      : null;
  }
  if (msg.kind === "need" || msg.kind === "resend" || msg.kind === "have") {
    return { kind: msg.kind, clipId: msg.clipId };
  }
  return null;
}

interface Link {
  pc: RTCPeerConnection;
  dc: RTCDataChannel | null;
  pendingIce: RTCIceCandidateInit[];
  sending: boolean;
}

interface Incoming {
  clipId: string;
  videoType: string;
  videoSize: number;
  videoHash: string;
  stemType?: string;
  stemSize?: number;
  stemHash?: string;
  video: ArrayBuffer[];
  stem: ArrayBuffer[];
  videoBytes: number;
  stemBytes: number;
  phase: "video" | "stem";
}

/** Send and receive Room-only Clip files over WebRTC. The Room server only relays signals. */
export class ClipSession {
  private links = new Map<string, Link>();
  private incoming = new Map<string, Incoming>();
  private have = new Map<string, Set<string>>();
  private asked = new Set<string>();
  private room: Room | null = null;
  error: string | null = null;
  onChange: () => void = () => {};

  constructor(
    readonly selfId: string,
    private send: (to: string, payload: ClipSignal) => void,
  ) {}

  handleSignal(from: string, raw: unknown) {
    const signal = parseSignal(raw);
    if (!signal) return;
    if (signal.kind === "need" || signal.kind === "resend") {
      void this.sendClip(from, signal.clipId, signal.kind === "resend");
      return;
    }
    if (signal.kind === "have") {
      this.markHave(signal.clipId, from);
      return;
    }
    if (signal.kind === "offer") {
      void this.acceptOffer(from, signal.clipId, signal.sdp);
      return;
    }
    const link = this.links.get(this.linkKey(from, signal.clipId));
    if (!link) return;
    if (signal.kind === "answer") {
      void link.pc.setRemoteDescription(signal.sdp).then(() => this.flushIce(link));
      return;
    }
    if (link.pc.remoteDescription) void link.pc.addIceCandidate(signal.candidate);
    else link.pendingIce.push(signal.candidate);
  }

  sync(room: Room) {
    this.room = room;
    if (room.phase === "closed") {
      this.close();
      dropRoomClips();
      this.onChange();
      return;
    }
    const needed = new Set(neededClipIds(room));
    for (const clip of [room.clip, room.lastDub?.clip]) {
      if (!clip || !needed.has(clip.id) || !clip.sourcePlayerId) continue;
      if (clip.sourcePlayerId === this.selfId) {
        if (!held.has(clip.id) && received.has(clip.id)) held.set(clip.id, received.get(clip.id)!);
        for (const peer of this.peers(room)) {
          if (peer === this.selfId) continue;
          void this.sendClip(peer, clip.id, false);
        }
      } else if (!filesFor(clip.id) && !this.asked.has(clip.id)) {
        this.asked.add(clip.id);
        this.send(clip.sourcePlayerId, { kind: "need", clipId: clip.id });
      }
    }
    this.onChange();
  }

  ready(clip: Clip | null | undefined): boolean {
    if (!clip) return true;
    if (!isPeerUrl(clip.videoUrl)) return true;
    return Boolean(resolveClip(clip));
  }

  everyoneHas(clip: Clip | null | undefined): boolean {
    if (!clip || !isPeerUrl(clip.videoUrl) || !this.room) return true;
    if (clip.sourcePlayerId !== this.selfId) return this.ready(clip);
    const have = this.have.get(clip.id) ?? new Set();
    // Host Screen still receives the file, but Start recording waits on Players only.
    return this.room.players.every((p) => p.id === this.selfId || have.has(p.id));
  }

  resend(clipId: string) {
    const source = this.sourceOf(clipId);
    if (!source) return;
    if (source === this.selfId) {
      if (!this.room) return;
      for (const peer of this.peers(this.room)) {
        if (peer !== this.selfId) void this.sendClip(peer, clipId, true);
      }
      return;
    }
    received.delete(clipId);
    this.asked.delete(clipId);
    revokeClip(clipId);
    this.send(source, { kind: "resend", clipId });
    this.onChange();
  }

  close() {
    for (const link of this.links.values()) {
      link.dc?.close();
      link.pc.close();
    }
    this.links.clear();
    this.incoming.clear();
  }

  private peers(room: Room): string[] {
    return [...room.players.map((p) => p.id), SCREEN_ID];
  }

  private sourceOf(clipId: string): string | null {
    const clip = this.room?.clip?.id === clipId ? this.room.clip : this.room?.lastDub?.clip.id === clipId ? this.room.lastDub.clip : null;
    return clip?.sourcePlayerId ?? null;
  }

  private linkKey(peerId: string, clipId: string) {
    return `${peerId}:${clipId}`;
  }

  private markHave(clipId: string, peerId: string) {
    const set = this.have.get(clipId) ?? new Set();
    set.add(peerId);
    this.have.set(clipId, set);
    this.onChange();
  }

  private async sendClip(peerId: string, clipId: string, force: boolean) {
    const files = filesFor(clipId);
    if (!files) {
      this.error = "This Clip file is missing on the submitter's device.";
      this.onChange();
      return;
    }
    const link = await this.ensureLink(peerId, clipId, true);
    if (!link.dc || link.dc.readyState !== "open") return;
    if (link.sending) return;
    if (!force && this.have.get(clipId)?.has(peerId)) return;
    link.sending = true;
    try {
      await this.writeFiles(link.dc, clipId, files);
    } catch {
      this.error = "Couldn't send the Clip. Stay on the same network and try again.";
      this.onChange();
    } finally {
      link.sending = false;
    }
  }

  private async acceptOffer(from: string, clipId: string, sdp: RTCSessionDescriptionInit) {
    const link = await this.ensureLink(from, clipId, false);
    await link.pc.setRemoteDescription(sdp);
    await this.flushIce(link);
    const answer = await link.pc.createAnswer();
    await link.pc.setLocalDescription(answer);
    this.send(from, { kind: "answer", clipId, sdp: answer });
  }

  private async ensureLink(peerId: string, clipId: string, offer: boolean): Promise<Link> {
    const key = this.linkKey(peerId, clipId);
    const existing = this.links.get(key);
    if (existing) return existing;
    const pc = new RTCPeerConnection({ iceServers: [{ urls: STUN_SERVER }] });
    const link: Link = { pc, dc: null, pendingIce: [], sending: false };
    this.links.set(key, link);
    pc.onicecandidate = (event) => {
      if (event.candidate) this.send(peerId, { kind: "ice", clipId, candidate: event.candidate.toJSON() });
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "failed") {
        this.error = "Couldn't send the Clip. Stay on the same network and try again.";
        this.onChange();
      }
    };
    if (offer) {
      const dc = pc.createDataChannel("clip");
      this.bindChannel(peerId, clipId, dc, link);
      const desc = await pc.createOffer();
      await pc.setLocalDescription(desc);
      this.send(peerId, { kind: "offer", clipId, sdp: desc });
    } else {
      pc.ondatachannel = (event) => this.bindChannel(peerId, clipId, event.channel, link);
    }
    return link;
  }

  private bindChannel(peerId: string, clipId: string, dc: RTCDataChannel, link: Link) {
    link.dc = dc;
    dc.binaryType = "arraybuffer";
    dc.onopen = () => {
      if (filesFor(clipId) && this.sourceOf(clipId) === this.selfId) void this.sendClip(peerId, clipId, false);
    };
    dc.onmessage = (event) => {
      void this.onChannelMessage(peerId, clipId, dc, event.data);
    };
  }

  private async onChannelMessage(peerId: string, clipId: string, dc: RTCDataChannel, data: unknown) {
    if (typeof data === "string") {
      const msg = JSON.parse(data) as Record<string, unknown>;
      if (msg.type === "meta") {
        this.incoming.set(peerId, {
          clipId,
          videoType: String(msg.videoType ?? "video/mp4"),
          videoSize: Number(msg.videoSize),
          videoHash: String(msg.videoHash ?? ""),
          stemType: typeof msg.stemType === "string" ? msg.stemType : undefined,
          stemSize: typeof msg.stemSize === "number" ? msg.stemSize : undefined,
          stemHash: typeof msg.stemHash === "string" ? msg.stemHash : undefined,
          video: [],
          stem: [],
          videoBytes: 0,
          stemBytes: 0,
          phase: "video",
        });
        return;
      }
      if (msg.type === "done") {
        await this.finishReceive(peerId, clipId, dc);
        return;
      }
      if (msg.type === "have") this.markHave(clipId, peerId);
      if (msg.type === "bad") void this.sendClip(peerId, clipId, true);
      return;
    }
    const incoming = this.incoming.get(peerId);
    if (!incoming || !(data instanceof ArrayBuffer)) return;
    if (incoming.phase === "video") {
      incoming.video.push(data);
      incoming.videoBytes += data.byteLength;
      if (incoming.videoBytes >= incoming.videoSize && incoming.stemSize) incoming.phase = "stem";
    } else {
      incoming.stem.push(data);
      incoming.stemBytes += data.byteLength;
    }
  }

  private async finishReceive(peerId: string, clipId: string, dc: RTCDataChannel) {
    const incoming = this.incoming.get(peerId);
    this.incoming.delete(peerId);
    if (!incoming) return;
    const videoBuf = concatChunks(incoming.video, incoming.videoSize);
    const stemBuf = incoming.stemSize ? concatChunks(incoming.stem, incoming.stemSize) : undefined;
    if (!videoBuf || (incoming.stemSize && !stemBuf)) {
      dc.send(JSON.stringify({ type: "bad" }));
      this.error = "The Clip arrived damaged. Asking for it again.";
      this.onChange();
      return;
    }
    const video = new Blob([videoBuf], { type: incoming.videoType });
    const stem = stemBuf ? new Blob([stemBuf], { type: incoming.stemType }) : undefined;
    if ((await sha256(video)) !== incoming.videoHash || (stem && incoming.stemHash && (await sha256(stem)) !== incoming.stemHash)) {
      dc.send(JSON.stringify({ type: "bad" }));
      this.error = "The Clip arrived damaged. Asking for it again.";
      this.onChange();
      return;
    }
    received.set(clipId, { video, stem });
    revokeClip(clipId);
    this.error = null;
    dc.send(JSON.stringify({ type: "have" }));
    const source = this.sourceOf(clipId);
    if (source) this.send(source, { kind: "have", clipId });
    this.onChange();
  }

  private async writeFiles(dc: RTCDataChannel, clipId: string, files: ClipFiles) {
    const meta = {
      type: "meta",
      clipId,
      videoType: files.video.type || "video/mp4",
      videoSize: files.video.size,
      videoHash: await sha256(files.video),
      ...(files.stem
        ? { stemType: files.stem.type || "audio/wav", stemSize: files.stem.size, stemHash: await sha256(files.stem) }
        : {}),
    };
    dc.send(JSON.stringify(meta));
    await sendBlob(dc, files.video);
    if (files.stem) await sendBlob(dc, files.stem);
    dc.send(JSON.stringify({ type: "done" }));
  }

  private async flushIce(link: Link) {
    const pending = link.pendingIce.splice(0);
    for (const candidate of pending) await link.pc.addIceCandidate(candidate);
  }
}

async function sendBlob(dc: RTCDataChannel, blob: Blob) {
  const buf = await blob.arrayBuffer();
  for (let offset = 0; offset < buf.byteLength; offset += CHUNK) {
    while (dc.bufferedAmount > 1_000_000) {
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    dc.send(buf.slice(offset, offset + CHUNK));
  }
}
