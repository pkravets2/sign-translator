// Hand shapes from MediaPipe's 21 hand landmarks. No imports, so it can be tested on its own.
// Landmarks: 0 wrist, thumb 1-4, index 5-8, middle 9-12, ring 13-16, pinky 17-20.
const FINGERS = [[5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16], [17, 18, 19, 20]];

// Returns "open" (flat hand, fingers out), "fist", "thumb" (thumbs up) or null.
export function handShape(lm, W, H) {
  const P = lm.map(p => ({ x: p.x * W, y: p.y * H }));
  const d = (a, b) => Math.hypot(P[a].x - P[b].x, P[a].y - P[b].y);
  const palm = d(0, 9) || 1;
  const straight = ([m, p, q, t]) => d(m, t) / (d(m, p) + d(p, q) + d(q, t));
  const out = FINGERS.filter(f => straight(f) > 0.82 && d(f[3], 0) > d(f[1], 0) * 1.05).length;
  const curled = FINGERS.filter(f => d(f[3], 0) < d(f[1], 0) * 1.02).length;

  if (out === 4) return "open";
  if (out > 0 || curled < 3) return null;
  // A thumb standing clear of the fist and pointing up, not one resting against it.
  const thumbUp = straight([1, 2, 3, 4]) > 0.8
    && P[2].y - P[4].y > 0.45 * palm
    && P[5].y - P[4].y > 0.25 * palm
    && d(4, 5) / palm > 0.6;
  if (thumbUp) return "thumb";
  return curled === 4 ? "fist" : null;
}

// Counts direction reversals in a signal, to catch a wave or a head shake.
export class Oscillation {
  constructor(threshold, windowMs) {
    this.threshold = threshold; this.windowMs = windowMs;
    this.reset();
  }
  reset() { this.extreme = null; this.dir = 0; this.reversals = []; }
  push(v, t) {
    if (this.extreme === null) { this.extreme = v; return false; }
    const th = this.threshold;
    if (this.dir === 0) {
      if (Math.abs(v - this.extreme) > th) { this.dir = Math.sign(v - this.extreme); this.extreme = v; }
    } else if (this.dir === 1) {
      if (v > this.extreme) this.extreme = v;
      else if (this.extreme - v > th) { this.dir = -1; this.extreme = v; this.reversals.push(t); }
    } else {
      if (v < this.extreme) this.extreme = v;
      else if (v - this.extreme > th) { this.dir = 1; this.extreme = v; this.reversals.push(t); }
    }
    this.reversals = this.reversals.filter(r => t - r < this.windowMs);
    if (this.reversals.length >= 2) { this.reversals.length = 0; return true; }
    return false;
  }
}
