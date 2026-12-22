import {
  Component,
  ElementRef,
  HostListener,
  NgZone,
  OnDestroy,
  afterNextRender,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';

/* ───────── 1. Plasma Cursor: comet trail + click burst + contextual pill label ───────── */
@Component({
  selector: 'app-cursor',
  template: `
    <canvas class="cur-fx" #fx aria-hidden="true"></canvas>
    <div class="cur dot" #d aria-hidden="true"></div>
    <div class="cur ring" #r aria-hidden="true">
      <span class="cur-lbl" #lbl></span>
    </div>
  `,
  styles: `
    :host{pointer-events:none}
    .cur-fx{position:fixed;inset:0;width:100%;height:100%;z-index:9998;pointer-events:none}
    .cur-lbl{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%) scale(.6);font:700 9px/1 'JetBrains Mono',monospace;letter-spacing:.12em;color:#eef2ff;white-space:nowrap;opacity:0;transition:opacity .2s,transform .25s}
    .ring.lbl .cur-lbl{opacity:1;transform:translate(-50%,-50%) scale(1)}
    .ring.down{transform-origin:center;filter:brightness(1.4)}
  `,
})
export class Cursor implements OnDestroy {
  d = viewChild.required<ElementRef<HTMLElement>>('d');
  r = viewChild.required<ElementRef<HTMLElement>>('r');
  lbl = viewChild.required<ElementRef<HTMLElement>>('lbl');
  fx = viewChild.required<ElementRef<HTMLCanvasElement>>('fx');
  private stop = () => {};

  constructor() {
    const zone = inject(NgZone);
    afterNextRender(() => {
      if (!matchMedia('(pointer:fine)').matches || !matchMedia('(hover:hover)').matches) return;
      const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
      document.body.classList.add('nocur');

      zone.runOutsideAngular(() => {
        const dot = this.d().nativeElement;
        const ring = this.r().nativeElement;
        const label = this.lbl().nativeElement;
        const cv = this.fx().nativeElement;
        const ctx = cv.getContext('2d')!;

        let w = 0, h = 0, raf = 0;
        let x = innerWidth / 2, y = innerHeight / 2, rx = x, ry = y;
        let lx = x, ly = y, active = false;
        const sparks: { x: number; y: number; vx: number; vy: number; life: number; max: number; sz: number; col: string }[] = [];
        const colors = ['#22d3ee', '#2f6bff', '#7ee8fa', '#ff7a45'];

        const resize = () => {
          const dpr = Math.min(devicePixelRatio, 2);
          w = innerWidth; h = innerHeight;
          cv.width = w * dpr; cv.height = h * dpr;
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        };
        resize();

        const getLabel = (el: HTMLElement | null): string => {
          if (!el) return '';
          const custom = el.closest<HTMLElement>('[data-cursor]');
          if (custom?.dataset['cursor']) return custom.dataset['cursor'];
          if (el.closest('.shot')) return 'ZOOM';
          if (el.closest('skill-sphere')) return 'DRAG';
          if (el.closest('.dl,.cv')) return 'CV PDF';
          if (el.closest('button')) return 'CLICK';
          const a = el.closest('a');
          if (a) return a.target === '_blank' ? 'OPEN ↗' : 'VOIR';
          return '';
        };

        const spawn = (px: number, py: number, count: number, speed = 1.6) => {
          if (reduce) return;
          for (let i = 0; i < count; i++) {
            const ang = Math.random() * Math.PI * 2;
            const sp = (0.3 + Math.random()) * speed;
            sparks.push({
              x: px, y: py,
              vx: Math.cos(ang) * sp,
              vy: Math.sin(ang) * sp,
              life: 0,
              max: 18 + Math.random() * 20,
              sz: 1 + Math.random() * 2.2,
              col: colors[(Math.random() * colors.length) | 0],
            });
          }
          if (sparks.length > 90) sparks.splice(0, sparks.length - 90);
        };

        const onMove = (e: MouseEvent) => {
          active = true;
          x = e.clientX; y = e.clientY;
          dot.style.transform = `translate(${x}px,${y}px)`;

          const target = e.target as HTMLElement | null;
          const isBig = !!target?.closest('a,button,[tilt],[spot],.shot,skill-sphere,input,select');
          const txt = getLabel(target);
          ring.classList.toggle('big', isBig);
          ring.classList.toggle('lbl', !!txt);
          if (label.textContent !== txt) label.textContent = txt;

          if (Math.hypot(x - lx, y - ly) > 10) {
            spawn(x, y, 1, 0.7);
            lx = x; ly = y;
          }
        };

        const onDown = (e: MouseEvent) => {
          ring.classList.add('down');
          spawn(e.clientX, e.clientY, 12, 3.2);
        };
        const onUp = () => ring.classList.remove('down');
        const onLeave = () => { active = false; ring.classList.remove('big', 'lbl'); };

        addEventListener('resize', resize);
        addEventListener('mousemove', onMove, { passive: true });
        addEventListener('mousedown', onDown);
        addEventListener('mouseup', onUp);
        document.addEventListener('mouseleave', onLeave);

        const loop = () => {
          rx += (x - rx) * 0.16;
          ry += (y - ry) * 0.16;
          ring.style.transform = `translate(${rx}px,${ry}px)`;

          if (!reduce) {
            ctx.clearRect(0, 0, w, h);
            for (let i = sparks.length - 1; i >= 0; i--) {
              const p = sparks[i];
              p.life++;
              p.x += p.vx; p.y += p.vy;
              p.vx *= 0.94; p.vy *= 0.94;
              const a = Math.max(0, 1 - p.life / p.max);
              if (a <= 0) { sparks.splice(i, 1); continue; }
              ctx.globalAlpha = active ? a * 0.85 : a * 0.4;
              ctx.fillStyle = p.col;
              ctx.shadowBlur = 8;
              ctx.shadowColor = p.col;
              ctx.beginPath();
              ctx.arc(p.x, p.y, p.sz * a, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.globalAlpha = 1;
            ctx.shadowBlur = 0;
          }
          raf = requestAnimationFrame(loop);
        };
        loop();

        this.stop = () => {
          cancelAnimationFrame(raf);
          removeEventListener('resize', resize);
          removeEventListener('mousemove', onMove);
          removeEventListener('mousedown', onDown);
          removeEventListener('mouseup', onUp);
          document.removeEventListener('mouseleave', onLeave);
          document.body.classList.remove('nocur');
        };
      });
    });
  }

  ngOnDestroy() { this.stop(); }
}

/* ───────── 2. 3D Constellation Skill Sphere: rings, links, hover glow & swipe inertia ───────── */
type SkillNode = { w: string; c: string; x: number; y: number; z: number };

@Component({
  selector: 'skill-sphere',
  template: `<canvas #c (click)="onClick()" aria-label="Sphère interactive de compétences"></canvas>`,
  styles: `:host{display:block;width:100%;aspect-ratio:1;max-width:520px;margin:auto;position:relative}canvas{width:100%;height:100%;touch-action:pan-y;cursor:grab}canvas:active{cursor:grabbing}`,
})
export class SkillSphere implements OnDestroy {
  c = viewChild.required<ElementRef<HTMLCanvasElement>>('c');
  pick = output<string>();
  private stop = () => {};
  private hoveredWord = '';

  private readonly items: [string, string][] = [
    ['Java', '#60a5fa'], ['Spring Boot', '#60a5fa'], ['JEE', '#60a5fa'], ['PHP', '#60a5fa'], ['Laravel', '#60a5fa'], ['.NET', '#60a5fa'],
    ['Angular', '#22d3ee'], ['React', '#22d3ee'], ['JavaScript', '#22d3ee'], ['Tailwind', '#22d3ee'], ['HTML', '#22d3ee'], ['CSS', '#22d3ee'],
    ['Spring AI', '#ff9a62'], ['LangChain', '#ff9a62'], ['RAG', '#ff9a62'], ['Agentic RAG', '#ff9a62'], ['MCP', '#ff9a62'], ['pgvector', '#ff9a62'], ['LLM', '#ff9a62'],
    ['PostgreSQL', '#a78bfa'], ['MySQL', '#a78bfa'], ['SQL Server', '#a78bfa'],
    ['Docker', '#7ee8fa'], ['Linux', '#7ee8fa'], ['Git', '#7ee8fa'], ['GitHub', '#7ee8fa'], ['CI/CD', '#7ee8fa'], ['Jira', '#7ee8fa'], ['Figma', '#7ee8fa'],
    ['MVC', '#94a3b8'], ['Scrum', '#94a3b8'], ['Agile', '#94a3b8'], ['POO', '#94a3b8'],
  ];

  onClick() {
    if (this.hoveredWord) this.pick.emit(this.hoveredWord);
  }

  constructor() {
    const zone = inject(NgZone);
    afterNextRender(() => zone.runOutsideAngular(() => {
      const cv = this.c().nativeElement;
      const g = cv.getContext('2d')!;
      const N = this.items.length;
      const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

      let S = 500, raf = 0;
      let a = 0.2, b = 0, ax = 0.0028, ay = 0.0045;
      let targetAx = ax, targetAy = ay;
      let mx = -999, my = -999, tx = 0, ty = 0, touching = false, time = 0;

      const P: SkillNode[] = this.items.map(([w, c], i) => {
        const y = 1 - (i / (N - 1)) * 2;
        const rad = Math.sqrt(Math.max(0, 1 - y * y));
        const th = i * 2.39996323;
        return { w, c, x: Math.cos(th) * rad, y, z: Math.sin(th) * rad };
      });

      const rs = () => {
        const d = Math.min(devicePixelRatio, 2);
        S = cv.clientWidth || 420;
        cv.width = S * d; cv.height = S * d;
        g.setTransform(d, 0, 0, d, 0, 0);
      };
      rs();

      const onMove = (e: MouseEvent) => {
        const r = cv.getBoundingClientRect();
        mx = e.clientX - r.left; my = e.clientY - r.top;
        targetAy = ((mx / r.width) - 0.5) * 0.036;
        targetAx = -((my / r.height) - 0.5) * 0.036;
      };
      const onLeave = () => { mx = -999; my = -999; targetAx = 0.0028; targetAy = 0.0045; };
      const onTS = (e: TouchEvent) => { touching = true; tx = e.touches[0].clientX; ty = e.touches[0].clientY; };
      const onTM = (e: TouchEvent) => {
        const t = e.touches[0];
        ay = targetAy = (t.clientX - tx) * 0.0024;
        ax = targetAx = -(t.clientY - ty) * 0.0024;
        tx = t.clientX; ty = t.clientY;
      };
      const onTE = () => { touching = false; targetAx = 0.0028; targetAy = 0.0045; };

      addEventListener('resize', rs);
      cv.addEventListener('mousemove', onMove);
      cv.addEventListener('mouseleave', onLeave);
      cv.addEventListener('touchstart', onTS, { passive: true });
      cv.addEventListener('touchmove', onTM, { passive: true });
      cv.addEventListener('touchend', onTE);

      const drawOrbit = (cx: number, cy: number, rx: number, ry: number, rot: number, col: string) => {
        g.save();
        g.translate(cx, cy);
        g.rotate(rot);
        g.beginPath();
        g.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        g.strokeStyle = col;
        g.lineWidth = 1;
        g.stroke();
        g.restore();
      };

      const loop = () => {
        const cx = S / 2, cy = S / 2, R = S * 0.37;
        const k = Math.max(0.7, Math.min(1.1, S / 470));
        g.clearRect(0, 0, S, S);

        if (!reduce) {
          time += 0.01;
          ax += (targetAx - ax) * (touching ? 0.35 : 0.05);
          ay += (targetAy - ay) * (touching ? 0.35 : 0.05);
          a += ax; b += ay;
        }

        drawOrbit(cx, cy, R * 1.13, R * 0.34, 0.42 + Math.sin(time * 0.4) * 0.08, 'rgba(34,211,238,0.16)');
        drawOrbit(cx, cy, R * 1.07, R * 0.42, -0.58 + Math.cos(time * 0.3) * 0.06, 'rgba(47,107,255,0.18)');

        const core = g.createRadialGradient(cx, cy, 0, cx, cy, R * 0.72);
        core.addColorStop(0, 'rgba(47,107,255,0.22)');
        core.addColorStop(0.6, 'rgba(34,211,238,0.06)');
        core.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = core;
        g.beginPath();
        g.arc(cx, cy, R * 0.72, 0, Math.PI * 2);
        g.fill();

        const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
        const pts = P.map(p => {
          const y1 = p.y * ca - p.z * sa, z1 = p.y * sa + p.z * ca;
          const x2 = p.x * cb + z1 * sb, z2 = -p.x * sb + z1 * cb;
          const sx = cx + x2 * R, sy = cy + y1 * R;
          return { ...p, x: x2, y: y1, z: z2, sx, sy, s: (z2 + 1.6) / 2.6 };
        });

        let hov = -1, best = 44;
        if (mx >= 0) {
          pts.forEach((p, i) => {
            if (p.z < -0.25) return;
            const d = Math.hypot(p.sx - mx, p.sy - my);
            if (d < best) { best = d; hov = i; }
          });
        }
        this.hoveredWord = hov >= 0 ? pts[hov].w : '';

        g.lineWidth = 0.8;
        for (let i = 0; i < pts.length; i++) {
          for (let j = i + 1; j < pts.length; j++) {
            const p = pts[i], q = pts[j];
            const d = Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z);
            if (d > 0.76) continue;
            const isHov = i === hov || j === hov;
            const alpha = (1 - d / 0.76) * ((p.s + q.s) * 0.5);
            g.strokeStyle = isHov ? pts[hov].c : '#4d7cff';
            g.globalAlpha = isHov ? Math.min(0.95, alpha * 1.45) : alpha * 0.22;
            g.beginPath();
            g.moveTo(p.sx, p.sy);
            g.lineTo(q.sx, q.sy);
            g.stroke();
          }
        }

        pts.sort((p, q) => p.z - q.z).forEach(p => {
          const isHov = p.w === this.hoveredWord;
          const front = p.z > 0.22;

          g.globalAlpha = isHov ? 1 : Math.max(0.18, p.s * 0.75);
          g.fillStyle = isHov ? '#ffffff' : p.c;
          g.shadowBlur = isHov ? 18 : front ? 8 : 0;
          g.shadowColor = p.c;
          g.beginPath();
          g.arc(p.sx, p.sy - 12 * k, isHov ? 4.2 : 1.8 + p.s * 1.6, 0, Math.PI * 2);
          g.fill();

          g.globalAlpha = isHov ? 1 : Math.max(0.18, p.s);
          const fSize = Math.round(((isHov ? 15 : 10.5) + p.s * 11.5) * k);
          g.font = `${isHov ? 700 : 600} ${fSize}px 'Space Grotesk',sans-serif`;
          g.textAlign = 'center';
          g.fillStyle = isHov ? '#ffffff' : front ? p.c : '#8ea2e6';
          g.shadowBlur = isHov ? 20 : front ? 12 : 0;
          g.shadowColor = p.c;
          g.fillText(p.w, p.sx, p.sy + 4);
        });

        g.globalAlpha = 1;
        g.shadowBlur = 0;
        raf = requestAnimationFrame(loop);
      };
      loop();

      this.stop = () => {
        cancelAnimationFrame(raf);
        removeEventListener('resize', rs);
        cv.removeEventListener('mousemove', onMove);
        cv.removeEventListener('mouseleave', onLeave);
        cv.removeEventListener('touchstart', onTS);
        cv.removeEventListener('touchmove', onTM);
        cv.removeEventListener('touchend', onTE);
      };
    }));
  }

  ngOnDestroy() { this.stop(); }
}

/* ───────── 3. Cinema Laptop Gallery: counter, auto-play bar, swipe & zoom lightbox ───────── */
@Component({
  selector: 'shots',
  template: `
    <div class="dev" (mouseenter)="paused.set(true)" (mouseleave)="paused.set(false)">
      <div class="lap" (touchstart)="ts($event)" (touchend)="te($event)">
        <div class="bar">
          <i></i><i></i><i></i>
          <span class="url">{{ list()[i()].cap }}</span>
          <b class="cnt">{{ pad(i() + 1) }} / {{ pad(list().length) }}</b>
          <button class="auto" (click)="auto.set(!auto())" [class.on]="auto()" [attr.aria-label]="auto() ? 'Pause' : 'Lecture auto'">
            {{ auto() && !paused() && !zoom() ? '❚❚' : '▶' }}
          </button>
        </div>
        <div class="viewport">
          @if (auto() && !paused() && !zoom()) {
            @for (k of [i()]; track k) {
              <span class="pbar"></span>
            }
          }
          @for (s of list(); track s.src; let idx = $index) {
            @if (idx === i()) {
              <img class="shot" [src]="s.src" [alt]="s.cap" data-cursor="ZOOM" (click)="open()">
            }
          }
          <button class="nv l" (click)="go(-1)" aria-label="Précédent">‹</button>
          <button class="nv r" (click)="go(1)" aria-label="Suivant">›</button>
        </div>
      </div>
      <div class="base"></div>
    </div>

    <div class="thumbs">
      @for (s of list(); track s.src; let k = $index) {
        <button [class.on]="k === i()" (click)="pick(k)" [attr.aria-label]="s.cap">
          <img [src]="s.src" [alt]="s.cap" loading="lazy">
        </button>
      }
    </div>

    @if (zoom()) {
      <div class="lb" (click)="close()" (touchstart)="ts($event)" (touchend)="te($event)">
        <div class="lb-top" (click)="$event.stopPropagation()">
          <span>{{ pad(i() + 1) }} / {{ pad(list().length) }} · {{ list()[i()].cap }}</span>
          <div class="lb-act">
            <button class="lb-z" (click)="mag.set(!mag())" [class.on]="mag()" aria-label="Zoom">
              {{ mag() ? '− 100%' : '+ 175%' }}
            </button>
            <button class="lbx-in" (click)="close()" aria-label="Fermer">✕</button>
          </div>
        </div>
        <button class="lbn l" (click)="go(-1); $event.stopPropagation()" aria-label="Précédent">‹</button>
        <button class="lbn r" (click)="go(1); $event.stopPropagation()" aria-label="Suivant">›</button>
        <div class="lb-stage" [class.mag]="mag()" (click)="$event.stopPropagation()">
          <img [src]="list()[i()].src" [alt]="list()[i()].cap" (dblclick)="mag.set(!mag())">
        </div>
        <p><span class="kb">← → Naviguer · Double-clic Zoom · Échap Fermer</span></p>
      </div>
    }
  `,
  styles: `
    .viewport{position:relative;overflow:hidden;background:#02040a}
    .cnt{font:600 11px 'JetBrains Mono',monospace;color:#22d3ee;margin-left:auto;letter-spacing:.08em}
    .auto{border:1px solid #ffffff28;background:#ffffff0d;color:#eef2ff;width:24px;height:22px;border-radius:6px;font-size:9px;display:grid;place-items:center;margin-left:8px;transition:.2s}
    .auto.on{border-color:#22d3ee88;color:#22d3ee}
    .pbar{position:absolute;top:0;left:0;height:2px;width:100%;background:linear-gradient(90deg,#22d3ee,#2f6bff,#ff7a45);transform-origin:left;animation:sbar 4.6s linear;z-index:4;pointer-events:none}
    @keyframes sbar{from{transform:scaleX(0)}to{transform:scaleX(1)}}
    .lb-top{position:fixed;top:0;left:0;right:0;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 20px;background:linear-gradient(#04060df2,transparent);z-index:5;font:12px 'JetBrains Mono',monospace;color:#cbd5e1}
    .lb-act{display:flex;gap:8px;align-items:center}
    .lb-z,.lbx-in{height:38px;border-radius:99px;border:1px solid #ffffff38;background:#04060dcc;color:#fff;font:600 12px 'JetBrains Mono',monospace;padding:0 14px;display:grid;place-items:center;transition:.2s}
    .lbx-in{width:38px;padding:0;font-size:16px}
    .lb-z:hover,.lbx-in:hover,.lb-z.on{border-color:#22d3ee;background:#2f6bff44}
    .lb-stage{max-width:96vw;max-height:78svh;overflow:auto;border-radius:12px;display:grid;place-items:center;box-shadow:0 0 120px #2f6bff55}
    .lb-stage img{max-width:94vw;max-height:76svh;border-radius:10px;transition:transform .3s ease;cursor:zoom-in}
    .lb-stage.mag img{transform:scale(1.75);transform-origin:top center;cursor:zoom-out}
  `,
})
export class Shots implements OnDestroy {
  list = input.required<{ src: string; cap: string }[]>();
  i = signal(0);
  zoom = signal(false);
  auto = signal(false);
  paused = signal(false);
  mag = signal(false);
  pad = (n: number) => String(n).padStart(2, '0');
  current = computed(() => this.list()[this.i()]);

  private x0 = 0;
  private timer: ReturnType<typeof setInterval>;

  constructor() {
    this.timer = setInterval(() => {
      if (this.auto() && !this.paused() && !this.zoom() && this.list().length > 1) {
        this.go(1);
      }
    }, 4600);
  }

  go(d: number) {
    this.mag.set(false);
    this.i.update(v => (v + d + this.list().length) % this.list().length);
  }
  pick(k: number) {
    this.mag.set(false);
    this.i.set(k);
  }
  open() {
    this.mag.set(false);
    this.zoom.set(true);
    document.body.classList.add('lock');
  }
  close() {
    this.mag.set(false);
    this.zoom.set(false);
    document.body.classList.remove('lock');
  }
  ts(e: TouchEvent) { this.x0 = e.changedTouches[0].clientX; }
  te(e: TouchEvent) {
    const dx = e.changedTouches[0].clientX - this.x0;
    if (Math.abs(dx) > 45) this.go(dx < 0 ? 1 : -1);
  }

  @HostListener('document:keydown', ['$event'])
  k(e: KeyboardEvent) {
    if (!this.zoom()) return;
    if (e.key === 'Escape') this.close();
    if (e.key === 'ArrowRight') this.go(1);
    if (e.key === 'ArrowLeft') this.go(-1);
  }

  ngOnDestroy() {
    clearInterval(this.timer);
    document.body.classList.remove('lock');
  }
}
