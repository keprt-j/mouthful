const remembered = new Map<string, Promise<void>>();

/**
 * Remember a Room media key so video and Take requests can send the cookie.
 * Asks the server once per key; every later Room update resolves immediately.
 */
export function rememberMediaKey(code: string, key: string): Promise<void> {
  if (!key) return Promise.resolve();
  const id = `${code}:${key}`;
  const known = remembered.get(id);
  if (known) return known;
  const asking = fetch(`/api/rooms/${code}/session`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ key }),
  }).then(
    (res) => {
      if (!res.ok) remembered.delete(id);
    },
    () => {
      remembered.delete(id);
    },
  );
  remembered.set(id, asking);
  return asking;
}

export function hostKeyFor(code: string): string {
  return localStorage.getItem(`hostKey:${code}`) || sessionStorage.getItem(`hostKey:${code}`) || "";
}

export function storeHostKey(code: string, hostKey: string) {
  localStorage.setItem(`hostKey:${code}`, hostKey);
  sessionStorage.setItem(`hostKey:${code}`, hostKey);
}

export function markHostSeat(code: string) {
  sessionStorage.setItem(`asHost:${code}`, "1");
}

export function wantsHostSeat(code: string): boolean {
  return sessionStorage.getItem(`asHost:${code}`) === "1";
}

const NAME_KEY = "playerName";

/** The name last used on this device, so nobody retypes it. */
export function lastName(): string {
  return localStorage.getItem(NAME_KEY) ?? "";
}

export function rememberName(name: string) {
  if (name.trim()) localStorage.setItem(NAME_KEY, name.trim());
}
