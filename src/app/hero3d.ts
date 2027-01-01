import { Component } from '@angular/core';

/* ─────────────────────────────────────────────────────────────
   Backdrop — replaces the old Three.js space scene.

   The file keeps its old name (hero3d.ts) so you can drop it
   in without touching your project structure. There is no
   WebGL and no planets: a black surface with a fine grid,
   slowly drifting red glows, rising ember dots and a thin
   red horizon line. Pure CSS animation, in styles.css.
   ───────────────────────────────────────────────────────────── */

@Component({
  selector: 'app-backdrop',
  template: `
    <div class="backdrop" aria-hidden="true">
      <span class="backdrop-grid"></span>
      <span class="backdrop-glow"></span>
      <span class="backdrop-glow backdrop-glow-soft"></span>
      <span class="backdrop-line"></span>
      <span class="ember e1"></span>
      <span class="ember e2"></span>
      <span class="ember e3"></span>
      <span class="ember e4"></span>
      <span class="ember e5"></span>
      <span class="ember e6"></span>
    </div>
  `,
})
export class Backdrop {}

/** Backwards-compatible alias if anything still imports { Bg3d }. */
export { Backdrop as Bg3d };
