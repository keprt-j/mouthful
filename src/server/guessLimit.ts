/** Stop one address from trying Room Codes until one opens. */
export function createGuessLimit(max = 8, windowMs = 10 * 60 * 1000) {
  const misses = new Map<string, number[]>();

  function recent(ip: string, now: number): number[] {
    const kept = (misses.get(ip) ?? []).filter((at) => now - at < windowMs);
    misses.set(ip, kept);
    return kept;
  }

  return {
    blocked(ip: string, now = Date.now()): boolean {
      return recent(ip, now).length >= max;
    },
    miss(ip: string, now = Date.now()) {
      const kept = recent(ip, now);
      kept.push(now);
      misses.set(ip, kept);
    },
  };
}
