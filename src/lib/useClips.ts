"use client";

import { useCallback, useEffect, useState } from "react";
import type { Clip } from "@/game/types";
import { createIndexedDbClipLibrary, type StoredClip } from "@/lib/clipLibrary";
import { youtubeProblem } from "@/lib/youtubeClip";

export function useStarterClips(): { clips: Clip[]; state: "loading" | "ready" | "failed"; retry: () => void } {
  const [clips, setClips] = useState<Clip[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let gone = false;
    setState("loading");
    const get = (url: string) =>
      fetch(url).then((r) => {
        if (!r.ok) throw new Error(url);
        return r.json();
      });
    get("/clips/index.json")
      .then((ids: string[]) => Promise.all(ids.map((id) => get(`/clips/${id}/clip.json`))))
      .then((list: Clip[]) => {
        if (gone) return;
        setClips(list);
        setState("ready");
      })
      .catch(() => !gone && setState("failed"));
    return () => {
      gone = true;
    };
  }, [attempt]);
  return { clips, state, retry: useCallback(() => setAttempt((n) => n + 1), []) };
}

export function useMyClips() {
  const [mine, setMine] = useState<StoredClip[]>([]);
  const [loaded, setLoaded] = useState(false);
  const refresh = useCallback(async () => {
    try {
      setMine(await createIndexedDbClipLibrary().list());
    } catch {
      setMine([]);
    }
    setLoaded(true);
  }, []);
  useEffect(() => {
    void refresh();
  }, [refresh]);

  const remove = useCallback(
    async (entry: StoredClip) => {
      await createIndexedDbClipLibrary().remove(entry.clip.id);
      await refresh();
    },
    [refresh],
  );
  const restore = useCallback(
    async (entry: StoredClip) => {
      await createIndexedDbClipLibrary().save(entry);
      await refresh();
    },
    [refresh],
  );
  return { mine, loaded, refresh, remove, restore };
}

/** Why this Clip's YouTube video can't play any more, or null. */
export function useYoutubeProblem(videoUrl: string): string | null {
  const [problem, setProblem] = useState<string | null>(null);
  useEffect(() => {
    let gone = false;
    setProblem(null);
    void youtubeProblem(videoUrl).then((found) => !gone && setProblem(found));
    return () => {
      gone = true;
    };
  }, [videoUrl]);
  return problem;
}
