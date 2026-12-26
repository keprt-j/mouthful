/** Remember a Room media key so video and Take requests can send the cookie. */
export async function rememberMediaKey(code: string, key: string): Promise<void> {
  if (!key) return;
  await fetch(`/api/rooms/${code}/session`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ key }),
  });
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
