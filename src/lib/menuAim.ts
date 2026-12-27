export interface Point {
  x: number;
  y: number;
}

export interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

const side = (p: Point, a: Point, b: Point) => (p.x - b.x) * (a.y - b.y) - (a.x - b.x) * (p.y - b.y);

/**
 * True while the cursor is heading for an open submenu. The safe area is the
 * triangle from where the cursor just was to the submenu's nearest edge, so
 * cutting the corner across other items does not close it.
 */
export function aimingAt(from: Point, now: Point, submenu: Box): boolean {
  const near = submenu.left > from.x ? submenu.left : submenu.right;
  const a = { x: near, y: submenu.top - 8 };
  const b = { x: near, y: submenu.bottom + 8 };
  const d1 = side(now, from, a);
  const d2 = side(now, a, b);
  const d3 = side(now, b, from);
  const moved = Math.abs(now.x - from.x) > 0;
  return moved && !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
}
