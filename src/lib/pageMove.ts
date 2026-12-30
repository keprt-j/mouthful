/**
 * Go into a Room without a page load, so the browser still counts the press that lets sound play.
 * It moves the same way a full page load does: in from the right.
 */
export function goDeeper(push: () => void) {
  if (!("startViewTransition" in document) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return push();
  const from = location.pathname;
  const arrived = async () => {
    push();
    // The old page is held still meanwhile, so never wait long.
    const until = performance.now() + 500;
    while (location.pathname === from && performance.now() < until) await new Promise((r) => window.setTimeout(r, 16));
  };
  try {
    document.startViewTransition({ update: arrived, types: ["deeper"] });
  } catch {
    // Older browsers take only the function.
    document.startViewTransition(arrived);
  }
}
