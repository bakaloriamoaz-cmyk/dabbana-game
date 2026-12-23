// Pure game rules (no canvas, no DOM) so they can be unit-tested on their own.

/** Scroll speed (px per tick) at a given score. */
export function speedAt(score: number): number {
  return Math.min(3.6, 2.35 + score * 0.028);
}

/** Vertical opening between the two obstacles at a given score. */
export function gapAt(score: number): number {
  return Math.max(132, 158 - score * 0.9);
}

/** True if a circle touches or is inside a closed polygon. */
export function circleHitsPoly(cx: number, cy: number, r: number, pts: number[][]): boolean {
  let inside = false;
  const n = pts.length;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const [xi, yi] = pts[i];
    const [xj, yj] = pts[j];
    if (yi > cy !== yj > cy && cx < ((xj - xi) * (cy - yi)) / (yj - yi) + xi) inside = !inside;
  }
  if (inside) return true;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const [ax, ay] = pts[j];
    const [bx, by] = pts[i];
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy || 1;
    let t = ((cx - ax) * dx + (cy - ay) * dy) / len2;
    t = Math.max(0, Math.min(1, t));
    const px = ax + t * dx - cx;
    const py = ay + t * dy - cy;
    if (px * px + py * py < r * r) return true;
  }
  return false;
}
