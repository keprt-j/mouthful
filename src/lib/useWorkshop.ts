"use client";

import { useCallback, useEffect, useState } from "react";
import { accountFetch, useAccount } from "./account";
import type { MyWorkshop } from "./workshop";

/** What this person has published, and whether they review reports. Null while unknown or signed out. */
export function useMyWorkshop() {
  const account = useAccount();
  const id = account.state === "in" ? account.id : "";
  const [mine, setMine] = useState<MyWorkshop | null>(null);
  const [failed, setFailed] = useState(false);
  const refresh = useCallback(async () => {
    if (!id) return;
    setFailed(false);
    try {
      setMine(await accountFetch<MyWorkshop>("/api/workshop/mine"));
    } catch {
      // What loaded before still shows.
      setFailed(true);
    }
  }, [id]);
  useEffect(() => {
    setMine(null);
    setFailed(false);
    void refresh();
  }, [refresh]);
  return { published: mine, failed: failed && !mine, refresh };
}

let asked: Promise<boolean> | null = null;
/** Whether the Workshop and the contact form work on this server. Null until it answers. */
export function useWorkshopState(): boolean | null {
  const [open, setOpen] = useState<boolean | null>(null);
  useEffect(() => {
    let gone = false;
    asked ??= fetch("/api/workshop/open").then(async (res) => {
      if (!res.ok) throw new Error("The Workshop can't be reached.");
      return Boolean((await res.json()).open);
    });
    asked.then(
      (is) => !gone && setOpen(is),
      () => (asked = null),
    );
    return () => {
      gone = true;
    };
  }, []);
  return open;
}

/** False until the server says the Workshop is open. */
export const useWorkshopOpen = () => useWorkshopState() === true;
