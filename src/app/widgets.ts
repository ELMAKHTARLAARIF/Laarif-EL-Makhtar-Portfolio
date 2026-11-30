import { Component, ElementRef, HostListener, NgZone, OnDestroy, afterNextRender, inject, input, signal, viewChild } from '@angular/core';

/** Custom cursor (desktop only): dot + trailing ring that grows over interactive elements. */
@Component({ selector: 'app-cursor', template: '<div class="cur dot" #d></div><div class="cur ring" #r></div>' })
export class Cursor {
  d = viewChild.required<ElementRef<HTMLElement>>('d'); r = viewChild.required<ElementRef<HTMLElement>>('r');
  constructor() {
    const zone = inject(NgZone);
    afterNextRender(() => { if (!matchMedia('(pointer:fine)').matches || !matchMedia('(hover:hover)').matches) return; document.body.classList.add('nocur');
      zone.runOutsideAngular(() => { let x = 0, y = 0, rx = 0, ry = 0;
        addEventListener('mousemove', e => { x = e.clientX; y = e.clientY; this.d().nativeElement.style.transform = `translate(${x}px,${y}px)`;
          this.r().nativeElement.classList.toggle('big', !!(e.target as HTMLElement).closest('a,button,[tilt],[spot],.shot,input,select')); });
        const f = () => { rx += (x - rx) * 0.16; ry += (y - ry) * 0.16; this.r().nativeElement.style.transform = `translate(${rx}px,${ry}px)`; requestAnimationFrame(f); }; f(); });
    });
  }
}

/** Interactive 3D tag sphere: words on a Fibonacci sphere. Mouse (desktop) or horizontal swipe (touch) rotates it. */
@Component({ selector: 'skill-sphere', template: '<canvas #c></canvas>', styles: ':host{display:block;width:100%;aspect-ratio:1;max-width:520px;margin:auto}canvas{width:100%;height:100%;touch-action:pan-y}' })
export class SkillSphere implements OnDestroy {
  c = viewChild.required<ElementRef<HTMLCanvasElement>>('c'); private raf = 0;
  words = ['Java', 'Angular', 'Spring Boot', 'Spring AI', 'Laravel', '.NET', 'PHP', 'JavaScript', 'React', 'Tailwind', 'HTML', 'CSS', 'MySQL', 'PostgreSQL', 'SQL Server', 'Docker', 'Git', 'GitHub', 'Jira', 'Figma', 'JEE', 'LangChain', 'RAG', 'MCP', 'pgvector', 'MVC', 'Scrum', 'Agile', 'POO'];
  constructor() {
    const zone = inject(NgZone);
    afterNextRender(() => zone.runOutsideAngular(() => {
      const cv = this.c().nativeElement, g = cv.getContext('2d')!, N = this.words.length; let S = 500, ax = 0.004, ay = 0.006, a = 0, b = 0, tx = 0, ty = 0;
      const P = this.words.map((w, i) => { const y = 1 - (i / (N - 1)) * 2, rad = Math.sqrt(1 - y * y), th = i * 2.399963; return { w, x: Math.cos(th) * rad, y, z: Math.sin(th) * rad }; });
      const rs = () => { const d = Math.min(devicePixelRatio, 2); S = cv.clientWidth; cv.width = cv.height = S * d; g.setTransform(d, 0, 0, d, 0, 0); }; rs(); addEventListener('resize', rs);
      cv.addEventListener('mousemove', e => { const r = cv.getBoundingClientRect(); ay = ((e.clientX - r.left) / r.width - 0.5) * 0.05; ax = -((e.clientY - r.top) / r.height - 0.5) * 0.05; });
      cv.addEventListener('mouseleave', () => { ax = 0.004; ay = 0.006; });
      cv.addEventListener('touchstart', e => { tx = e.touches[0].clientX; ty = e.touches[0].clientY; }, { passive: true });
      cv.addEventListener('touchmove', e => { const t = e.touches[0]; ay = (t.clientX - tx) * 0.0016; ax = -(t.clientY - ty) * 0.0016; tx = t.clientX; ty = t.clientY; }, { passive: true });
      cv.addEventListener('touchend', () => { ax = 0.004; ay = 0.006; });
      const loop = () => { const k = Math.max(0.72, Math.min(1.1, S / 470)); g.clearRect(0, 0, S, S); a += ax; b += ay; const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
        P.map(p => { const y1 = p.y * ca - p.z * sa, z1 = p.y * sa + p.z * ca, x2 = p.x * cb + z1 * sb, z2 = -p.x * sb + z1 * cb; return { w: p.w, x: x2, y: y1, z: z2 }; })
            .sort((p, q) => p.z - q.z).forEach(p => { const s = (p.z + 1.6) / 2.6; g.globalAlpha = Math.max(0.15, s); g.font = `600 ${Math.round((11 + s * 13) * k)}px 'Space Grotesk'`; g.textAlign = 'center';
          const front = p.z > 0.3; g.shadowBlur = front ? 14 : 0; g.shadowColor = '#22d3ee'; g.fillStyle = front ? '#7ee8fa' : '#7d96ff'; g.fillText(p.w, S / 2 + p.x * S * 0.38, S / 2 + p.y * S * 0.38); });
        g.globalAlpha = 1; g.shadowBlur = 0; this.raf = requestAnimationFrame(loop); };
      loop();
    }));
  }
  ngOnDestroy() { cancelAnimationFrame(this.raf); }
}

/** Screenshot gallery in a laptop frame: arrows, thumbnails, swipe on touch, full-screen lightbox with close / prev / next buttons. */
@Component({ selector: 'shots', template: `
    <div class="dev"><div class="lap" (touchstart)="ts($event)" (touchend)="te($event)"><div class="bar"><i></i><i></i><i></i><span>{{ list()[i()].cap }}</span></div>
      <img class="shot" [src]="list()[i()].src" [alt]="list()[i()].cap" (click)="zoom.set(true)">
      <button class="nv l" (click)="go(-1)" aria-label="Précédent">‹</button><button class="nv r" (click)="go(1)" aria-label="Suivant">›</button></div><div class="base"></div></div>
    <div class="thumbs">@for (s of list(); track s.src; let k = $index) { <button [class.on]="k === i()" (click)="i.set(k)" [attr.aria-label]="s.cap"><img [src]="s.src" alt=""></button> }</div>
    @if (zoom()) { <div class="lb" (click)="zoom.set(false)" (touchstart)="ts($event)" (touchend)="te($event)">
      <button class="lbx" (click)="zoom.set(false)" aria-label="Fermer">✕</button>
      <button class="lbn l" (click)="go(-1); $event.stopPropagation()" aria-label="Précédent">‹</button><button class="lbn r" (click)="go(1); $event.stopPropagation()" aria-label="Suivant">›</button>
      <img [src]="list()[i()].src" alt="" (click)="$event.stopPropagation()"><p>{{ list()[i()].cap }} <span class="kb">· ← → · Échap</span></p></div> }` })
export class Shots {
  list = input.required<{ src: string; cap: string }[]>(); i = signal(0); zoom = signal(false); private x0 = 0;
  go(d: number) { this.i.update(v => (v + d + this.list().length) % this.list().length); }
  ts(e: TouchEvent) { this.x0 = e.changedTouches[0].clientX; }
  te(e: TouchEvent) { const dx = e.changedTouches[0].clientX - this.x0; if (Math.abs(dx) > 45) this.go(dx < 0 ? 1 : -1); }
  @HostListener('document:keydown', ['$event']) k(e: KeyboardEvent) { if (!this.zoom()) return; if (e.key === 'Escape') this.zoom.set(false); if (e.key === 'ArrowRight') this.go(1); if (e.key === 'ArrowLeft') this.go(-1); }
}