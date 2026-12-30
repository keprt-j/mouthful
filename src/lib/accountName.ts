import type { User } from "@supabase/supabase-js";
import { readAvatar, type CustomAvatar } from "./avatarLook";

type Signed = Pick<User, "user_metadata" | "identities"> & { id?: string; app_metadata?: Record<string, unknown> };

export const NAME_MIN = 2;
export const NAME_MAX = 20;

/** What a person picked for themselves. Only our server can write it, so it survives every later sign-in. */
export interface Persona {
  name: string;
  /** Decides the avatar's shape. */
  look: number;
  /** Shaped by hand. When it's here, it shows instead of the shape `look` gives. */
  avatar?: CustomAvatar;
}

/** Accept messy input: odd spacing and invisible characters go, the rest stays as typed. */
export const tidyName = (raw: string) =>
  raw
    .normalize("NFC")
    .replace(/[\p{Cc}\p{Cf}\p{Co}\p{Cn}\p{Zl}\p{Zp}]/gu, (c) => (/\s/.test(c) ? " " : ""))
    .replace(/\s+/g, " ")
    .trim();

export const nameLength = (raw: string) => [...tidyName(raw)].length;
export const nameFits = (raw: string) => nameLength(raw) >= NAME_MIN && nameLength(raw) <= NAME_MAX;

/** A steady number for anything with an id, so an avatar never changes by itself. */
export function lookOf(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return h >>> 0;
}

export const isLook = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n >= 0 && n <= 0xffffffff;

export function personaOf(user: Signed): Persona | null {
  const saved = user.app_metadata?.mouthful as Partial<Persona> | undefined;
  if (typeof saved?.name !== "string" || !nameFits(saved.name)) return null;
  const avatar = readAvatar(saved.avatar);
  return { name: tidyName(saved.name), look: isLook(saved.look) ? saved.look : lookOf(user.id ?? ""), ...(avatar && { avatar }) };
}

const nameIn = (about: Record<string, unknown> | undefined) =>
  [about?.full_name, about?.name, about?.user_name].find((n): n is string => typeof n === "string" && Boolean(n.trim()))?.trim();

const oldestFirst = (user: Signed) => [...(user.identities ?? [])].sort((a, b) => (a.created_at ?? "").localeCompare(b.created_at ?? ""));

/**
 * The name they picked, or else the one from whichever service they signed in with first. Supabase overwrites
 * `user_metadata` with the latest one, so using that makes a single account look like two.
 */
export function accountName(user: Signed): string {
  const picked = personaOf(user);
  if (picked) return picked.name;
  for (const identity of oldestFirst(user)) {
    const name = nameIn(identity.identity_data);
    if (name) return name;
  }
  return nameIn(user.user_metadata) ?? "Player";
}

const SERVICES: Record<string, string> = { google: "Google", discord: "Discord" };

/** The services that open this account, in the order they were added. */
export const accountServices = (user: Signed): string[] => oldestFirst(user).flatMap((i) => SERVICES[i.provider] ?? []);
