/**
 * Runs before the first paint of every full page load.
 * Pages have a depth: going deeper comes in from the right, and coming back comes in from the left.
 * A Dub's picture grows into its page, and shrinks back into its card when that card is still there.
 */
const script = `(() => {
  const depth = (path) => path === "/" ? 0 : path.startsWith("/dubs/") || path.startsWith("/workshop/") ? 2 : 1;
  const pathOf = (url) => { try { return new URL(url).pathname; } catch { return ""; } };
  const name = (here, there, moving) => {
    const picture = here.startsWith("/dubs/") ? ".stage-bone .clip-art, .dub-frame" : there.startsWith("/dubs/") ? 'a[href="' + there + '"] .clip-art' : "";
    if (!picture) return;
    // A rule of its own, so nothing React drew is touched.
    const rule = document.createElement("style");
    rule.textContent = picture + " { view-transition-name: picture; }";
    document.head.append(rule);
    moving.finished.finally(() => rule.remove());
  };
  addEventListener("pageswap", (e) => {
    if (e.viewTransition && e.activation) name(location.pathname, pathOf(e.activation.entry.url), e.viewTransition);
  });
  addEventListener("pagereveal", (e) => {
    const from = window.navigation && navigation.activation && navigation.activation.from;
    if (!e.viewTransition || !from) return;
    const there = pathOf(from.url), here = location.pathname, by = depth(here) - depth(there);
    if (by && e.viewTransition.types) e.viewTransition.types.add(by > 0 ? "deeper" : "back");
    name(here, there, e.viewTransition);
  });
  try {
    if (sessionStorage.getItem("mouthful-opened")) document.documentElement.dataset.opened = "";
    sessionStorage.setItem("mouthful-opened", "1");
  } catch {}
})();`;

export function PageMoves() {
  return <script dangerouslySetInnerHTML={{ __html: script }} />;
}
