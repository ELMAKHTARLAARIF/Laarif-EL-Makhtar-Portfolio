import { Component } from '@angular/core';


@Component({
  selector: 'app-backdrop',
  template: `
    <div class="backdrop" aria-hidden="true">
      <span class="backdrop-grid"></span>
      <span class="backdrop-glow"></span>
      <span class="backdrop-line"></span>
    </div>
  `,
})
export class Backdrop {}

/** Backwards-compatible alias if anything still imports { Bg3d }. */
export { Backdrop as Bg3d };
