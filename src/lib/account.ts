"use client";

import type { SupabaseClient, User } from "@supabase/supabase-js";
import { useSyncExternalStore } from "react";
import type { Room } from "@/game/types";
import { accountName, accountServices, lookOf, personaOf, type Persona } from "./accountName";
import type { CustomAvatar } from "./avatarLook";
import { rememberName } from "./mediaSession";

/**
 * Who is signed in on this browser.
 *
 * Supabase only handles signing in. Clips and Dubs go through our own server, which checks the token.
 * Its code is large, so it loads only for people who are signed in, or are signing in now.
 */
export type Provider = "google" | "discord";

export type Account =
  | { state: "loading" }
  /** This server has no accounts. */
  | { state: "off" }
  | { state: "out"; problem?: string }
  | {
      state: "in";
      id: string;
      name: string;
      /** Decides the avatar's shape. */
      look: number;
      avatar?: CustomAvatar;
      /** False until they've picked a name here, so the name is still the one Google or Discord gave. */
      picked: boolean;
      services: string[];
    };

const SESSION = "mouthful-session";
const LOADING: Account = { state: "loading" };

let account: Account = LOADING;
let started: Promise<void> | null = null;
let client: Promise<SupabaseClient | null> | null = null;
const watchers = new Set<() => void>();

function set(next: Account) {
  if (JSON.stringify(next) === JSON.stringify(account)) return;
  account = next;
  for (const tell of watchers) tell();
}

function adopt(user: User | undefined) {
  if (!user) return set({ state: "out" });
  set({ state: "in", id: user.id, name: accountName(user), look: personaOf(user)?.look ?? lookOf(user.id), avatar: personaOf(user)?.avatar, picked: Boolean(personaOf(user)), services: accountServices(user) });
}

async function config(): Promise<{ url?: string; key?: string }> {
  const res = await fetch("/api/account/config");
  if (!res.ok) throw new Error("Accounts can't be reached right now.");
  return res.json();
}

function connect(): Promise<SupabaseClient | null> {
  client ??= (async () => {
    const { url, key } = await config();
    if (!url || !key) return null;
    const { createClient } = await import("@supabase/supabase-js");
    const made = createClient(url, key, { auth: { flowType: "pkce", storageKey: SESSION, detectSessionInUrl: false } });
    // Signing in or out in another tab lands here too.
    made.auth.onAuthStateChange((event, session) => {
      if (event === "INITIAL_SESSION") return;
      const user = session?.user;
      if (!user || personaOf(user)) return adopt(user);
      // Supabase locks up if it's called from inside this callback, so ask once it has returned.
      window.setTimeout(() => void upToDate(made, user).then(adopt));
    });
    return made;
  })();
  client.catch(() => {
    client = null;
  });
  return client;
}

/** A session saved before the name was picked on another device doesn't know it, so ask before asking the person again. */
async function upToDate(supabase: SupabaseClient, user: User): Promise<User> {
  if (personaOf(user)) return user;
  const now = (await supabase.auth.getUser().catch(() => null))?.data.user;
  if (!now || !personaOf(now)) return user;
  void supabase.auth.refreshSession().catch(() => {});
  return now;
}

async function start() {
  const q = new URLSearchParams(location.search);
  const refused = q.get("error_description") ?? new URLSearchParams(location.hash.slice(1)).get("error_description");
  const code = q.get("code");
  try {
    if (localStorage.getItem(SESSION) || code) {
      const supabase = await connect();
      if (!supabase) return set({ state: "off" });
      if (code) {
        const { error } = await supabase.auth.exchangeCodeForSession(code);
        history.replaceState(null, "", location.pathname);
        if (error) return set({ state: "out", problem: "Sign-in didn't finish. Try again." });
      }
      const { data } = await supabase.auth.getSession();
      if (data.session) adopt(await upToDate(supabase, data.session.user));
      else set({ state: "out", problem: code ? "Sign-in didn't finish. Try again." : undefined });
      return;
    }
    set((await config()).url ? { state: "out", problem: refused ? "Sign-in was cancelled or refused. Try again." : undefined } : { state: "off" });
  } catch {
    set({ state: "out", problem: "Accounts can't be reached right now. Check your connection and reload." });
  }
}

/** Resolves once we know whether somebody is signed in. */
export function accountReady(): Promise<Account> {
  started ??= start();
  return started.then(() => account);
}

function watch(tell: () => void) {
  watchers.add(tell);
  void accountReady();
  return () => watchers.delete(tell);
}

export function useAccount(): Account {
  return useSyncExternalStore(watch, () => account, () => LOADING);
}

const LAST_SERVICE = "mouthful-last-service";

/** The service this browser signed in with last, so nobody has to remember which one they used. */
export function lastService(): Provider | null {
  const last = localStorage.getItem(LAST_SERVICE);
  return last === "google" || last === "discord" ? last : null;
}

/** Leaves the page for Google or Discord, and comes back to `/account`. */
export async function signIn(provider: Provider): Promise<void> {
  const supabase = await connect();
  if (!supabase) throw new Error("Accounts aren't set up on this server.");
  const { error } = await supabase.auth.signInWithOAuth({ provider, options: { redirectTo: `${location.origin}/account` } });
  if (error) throw new Error("Couldn't start signing in. Try again.");
  localStorage.setItem(LAST_SERVICE, provider);
}

export async function signOut(): Promise<void> {
  const supabase = await connect();
  // Only this browser. Other devices stay signed in.
  await supabase?.auth.signOut({ scope: "local" });
  set({ state: "out" });
}

let lastToken = "";
let closing = false;
if (typeof window !== "undefined") {
  window.addEventListener("pagehide", () => (closing = true));
  window.addEventListener("pageshow", () => (closing = false));
}

/** The server answered, and said no. Without one of these, it couldn't be reached at all. */
export class Refused extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

/** Call our server as the signed-in person. */
export async function accountFetch<T>(path: string, init: { method?: string; body?: unknown; headers?: Record<string, string> } = {}): Promise<T> {
  // A closing page has no time to look the session up again.
  const token = (closing && lastToken) || (await (await connect())?.auth.getSession())?.data.session?.access_token;
  if (!token) throw new Error("Sign in first.");
  lastToken = token;
  const res = await fetch(path, {
    keepalive: closing,
    method: init.method ?? "GET",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json", ...init.headers },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Refused(body.error || "Your account can't be reached right now. Try again in a moment.", res.status);
  return body as T;
}

/** Call a part of our server that's open to everyone, as the signed-in person when there is one. */
export async function openFetch<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  if ((await accountReady()).state === "in") return accountFetch<T>(path, init);
  const res = await fetch(path, { method: init.method ?? "GET" });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Refused(body.error || "That can't be reached right now. Try again in a moment.", res.status);
  return body as T;
}

/** The signed-in person's token, for uploads that report their progress. */
export async function accountToken(): Promise<string> {
  const token = (await (await connect())?.auth.getSession())?.data.session?.access_token;
  if (!token) throw new Error("Sign in first.");
  return token;
}

/** Save a new name and avatar. Every open tab follows. */
export async function savePersona(persona: Persona): Promise<void> {
  await accountFetch("/api/account", { method: "PATCH", body: persona });
  rememberName(persona.name);
  if (account.state === "in") set({ ...account, ...persona, avatar: persona.avatar, picked: true });
  // The saved session still carries the old name until it's renewed.
  await (await connect())?.auth.refreshSession().catch(() => {});
}

/** Delete the account and everything only it holds. */
export async function deleteAccount(): Promise<void> {
  await accountFetch("/api/account", { method: "DELETE" });
  await signOut();
}

const VOICES = "mouthful-voices";

export interface VoiceClaim {
  id: string;
  key: string;
}

/** Dubs recorded from this browser. The key is what lets this person take their voice out later, with or without an account. */
export function myVoices(): VoiceClaim[] {
  try {
    const list = JSON.parse(localStorage.getItem(VOICES) ?? "[]");
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function rememberVoice(dub: Room["lastDub"], playerId: string, key: string) {
  if (!dub?.id || !key || !dub.takes.some((t) => t.playerId === playerId)) return;
  const others = myVoices().filter((v) => v.id !== dub.id);
  localStorage.setItem(VOICES, JSON.stringify([{ id: dub.id, key }, ...others].slice(0, 50)));
}

export function forgetVoice(id: string) {
  localStorage.setItem(VOICES, JSON.stringify(myVoices().filter((v) => v.id !== id)));
}
