/**
 * How many pixels a phone draws (2026-12-22).
 *
 * renderer.js renderScale() keeps the long edge at 3,840 px in every browser,
 * which is what Arun wants on a computer. On a phone that was 6.8 MP on a panel
 * of 3.0 MP: more than half of the work was thrown away before it was seen. A
 * handheld with the mobile preset asks here instead: it starts at the first rung
 * it has the panel for and walks down only while frames are really late.
 *
 * After sustained smooth frames, probe a sharper rung. A failed probe
 * rolls back and delays the next attempt to avoid repeated reallocations.
 */
export const RUNGS = [1.8e6, 1.3e6, 0.95e6, 0.66e6];      // pixels; the last is the mobile preset's own budget
export const LATE_MS = 20, WINDOW = 90, SETTLE = 60;      // a median over this is late; frames per window; frames ignored after a change
const KEY = 'hb.px', KEEP = 3 * 864e5;

/** Pixel ratio for `budget` pixels on a w x h window whose panel has `dpr` pixels per css pixel. Never past the panel. */
export const phoneScale = (w, h, dpr, budget) => Math.min(dpr || 1, Math.sqrt(budget / Math.max(1, w * h)));

const median = (a) => a.slice().sort((x, y) => x - y)[a.length >> 1];

export class PixelLadder {
  constructor(store = globalThis.localStorage, now = Date.now()) {
    this.store = store; this.at = 0; this.cooldown = 0; this.done = false;
    try { const s = JSON.parse(store.getItem(KEY)); if (RUNGS[s?.at] && now - s.t < KEEP) this.at = s.at; } catch { /* none yet, or private mode */ }
    this.reset();
  }
  get budget() { return RUNGS[this.at]; }
  /** Frames from before a pause, a resize or a step say nothing about the next ones. */
  reset() { this.smooth = 0; this.ms = []; this.skip = SETTLE; this.late = 0; }
  #go(at, now) { this.at = at; this.reset(); try { this.store.setItem(KEY, JSON.stringify({ at, t: now })); } catch { /* private mode */ } return true; }
  /** One frame took `ms`. True when the budget changed: resize now. */
  frame(ms, now = Date.now()) {
    if (!(ms > 0) || ms > 250) return false;    // a chunk of city, a menu: not the pixels
    this.cooldown = Math.max(0, this.cooldown - ms);
    if (this.skip > 0) { this.skip--; return false; }
    if (this.ms.push(ms) < WINDOW) return false;
    const m = median(this.ms), was = this.before; this.ms = [];
    if (was) {
      this.before = 0;
      if (m > was * 0.93) { this.done = true; return this.#go(this.at - 1, now); }
    }
    if (this.probe != null) {
      const previous = this.probe;
      this.probe = null;
      if (m > LATE_MS) {
        this.cooldown = 60000;
        return this.#go(previous, now);
      }
    }
    this.smooth = m <= 17.5 ? this.smooth + 1 : 0;
    if (this.smooth >= 6 && !this.cooldown) {
      this.done = false;
      if (this.at > 0) {
        this.probe = this.at;
        return this.#go(this.at - 1, now);
      }
    }
    if (this.done) return false;
    this.late = m > LATE_MS ? this.late + 1 : 0;             // two windows in a row
    if (this.late < 2) return false;
    if (this.at === RUNGS.length - 1) { this.done = true; return false; }
    this.before = m;
    return this.#go(this.at + 1, now);
  }
}
