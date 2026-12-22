import {
  Component,
  Directive,
  ElementRef,
  HostListener,
  Input,
  NgZone,
  OnDestroy,
  OnInit,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { Bg3d, SpaceSector } from './hero3d';
import { Cursor, Shots, SkillSphere } from './widgets';

/* ───────── directives: smooth, leak-free reusable animations ───────── */
@Directive({ selector: '[tilt]' })
export class Tilt {
  private el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  @Input('tilt') amp: number | string = 14;
  @HostListener('mousemove', ['$event']) m(e: MouseEvent) {
    const r = this.el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    const x = px - 0.5, y = py - 0.5, a = +this.amp || 14;
    this.el.style.transform = `perspective(900px) rotateY(${x * a}deg) rotateX(${-y * a}deg) translateZ(10px)`;
    this.el.style.setProperty('--gx', `${(px * 100).toFixed(1)}%`);
    this.el.style.setProperty('--gy', `${(py * 100).toFixed(1)}%`);
    this.el.style.setProperty('--ga', '1');
  }
  @HostListener('mouseleave') l() {
    this.el.style.transform = '';
    this.el.style.setProperty('--ga', '0');
  }
}

@Directive({ selector: '[magnet]' })
export class Magnet {
  private el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  @HostListener('mousemove', ['$event']) m(e: MouseEvent) {
    const r = this.el.getBoundingClientRect();
    const dx = (e.clientX - r.left - r.width / 2) * 0.32;
    const dy = (e.clientY - r.top - r.height / 2) * 0.42;
    this.el.style.transform = `translate(${dx.toFixed(1)}px,${dy.toFixed(1)}px)`;
  }
  @HostListener('mouseleave') l() { this.el.style.transform = ''; }
}

/** Spotlight: a soft light follows the mouse inside the card. */
@Directive({ selector: '[spot]' })
export class Spot {
  private el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  @HostListener('mousemove', ['$event']) m(e: MouseEvent) {
    const r = this.el.getBoundingClientRect();
    this.el.style.setProperty('--sx', `${e.clientX - r.left}px`);
    this.el.style.setProperty('--sy', `${e.clientY - r.top}px`);
  }
}

/** Scroll reveal. Variants: reveal="left|right|zoom|flip" (default: slide up). */
@Directive({ selector: '[reveal]' })
export class Reveal implements OnInit, OnDestroy {
  @Input('reveal') kind = '';
  private el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private io?: IntersectionObserver;
  private tid?: ReturnType<typeof setTimeout>;
  ngOnInit() {
    this.el.classList.add('rv');
    if (this.kind) this.el.classList.add('rv-' + this.kind);
    this.io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      this.el.classList.add('in');
      this.io?.disconnect();
      this.tid = setTimeout(() => this.el.classList.add('done'), 1300);
    }, { threshold: 0.04, rootMargin: '0px 0px -8% 0px' });
    this.io.observe(this.el);
  }
  ngOnDestroy() { this.io?.disconnect(); clearTimeout(this.tid); }
}

/** Word-by-word slide-up title animation. */
@Directive({ selector: '[split]' })
export class Split implements OnDestroy {
  private io?: IntersectionObserver;
  constructor() {
    const el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    el.classList.add('sp');
    this.io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      this.io?.disconnect();
      const words = (el.textContent || '').trim().split(/\s+/);
      el.textContent = '';
      words.forEach((w, i) => {
        const o = document.createElement('span'), n = document.createElement('span');
        o.className = 'w'; n.textContent = w; n.style.setProperty('--i', String(i));
        o.appendChild(n); el.appendChild(o); el.appendChild(document.createTextNode(' '));
      });
      requestAnimationFrame(() => el.classList.add('sp-on'));
    }, { threshold: 0.2 });
    this.io.observe(el);
  }
  ngOnDestroy() { this.io?.disconnect(); }
}

/** Matrix decode text reveal — also replays on hover. */
@Directive({ selector: '[scramble]' })
export class Scramble implements OnDestroy {
  private el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private ch = '!<>-_/[]{}=+*^?#01';
  private fin = '';
  private io?: IntersectionObserver;
  private id?: ReturnType<typeof setInterval>;

  constructor() {
    this.fin = this.el.textContent || '';
    this.io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      this.io?.disconnect();
      this.play();
    });
    this.io.observe(this.el);
  }

  @HostListener('mouseenter') onHover() { this.play(); }

  private play() {
    clearInterval(this.id);
    const fin = this.fin;
    let f = 0;
    this.id = setInterval(() => {
      this.el.textContent = fin
          .split('')
          .map((c, i) => (c === ' ' || i < f / 2 ? c : this.ch[(Math.random() * this.ch.length) | 0]))
          .join('');
      if (++f > fin.length * 2) {
        this.el.textContent = fin;
        clearInterval(this.id);
      }
    }, 26);
  }

  ngOnDestroy() { this.io?.disconnect(); clearInterval(this.id); }
}

@Directive({ selector: '[count]' })
export class Count implements OnDestroy {
  @Input('count') to = 0;
  @Input() countSuffix = '';
  private io?: IntersectionObserver;
  private raf = 0;
  constructor() {
    const el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    this.io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      this.io?.disconnect();
      const t0 = performance.now();
      const st = (t: number) => {
        const k = Math.min(1, (t - t0) / 1400);
        const val = Math.round(this.to * (1 - Math.pow(1 - k, 3)));
        el.textContent = `${val}${k >= 1 ? this.countSuffix : ''}`;
        if (k < 1) this.raf = requestAnimationFrame(st);
      };
      this.raf = requestAnimationFrame(st);
    });
    this.io.observe(el);
  }
  ngOnDestroy() { this.io?.disconnect(); cancelAnimationFrame(this.raf); }
}

/** The road: --p = progress (0→1), --spd = velocity (0→1), lights checkpoints & updates HUD label + km/h. */
@Directive({ selector: '[scrollFill]' })
export class ScrollFill implements OnDestroy {
  private el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private t = 0;
  private lastY = scrollY;
  private lastT = performance.now();
  private items: HTMLElement[] = [];
  private hud: HTMLElement | null = null;
  private spdEl: HTMLElement | null = null;

  @HostListener('window:scroll') s() {
    const r = this.el.getBoundingClientRect();
    const p = Math.max(0, Math.min(1, (innerHeight * 0.65 - r.top) / r.height));
    const now = performance.now();
    const dt = Math.max(16, now - this.lastT);
    const vel = Math.abs(scrollY - this.lastY) / dt;
    this.lastY = scrollY; this.lastT = now;

    const kmh = Math.min(320, Math.round(vel * 115));
    const spd = Math.min(1, vel / 2.2);

    this.el.style.setProperty('--p', String(p));
    this.el.style.setProperty('--spd', spd.toFixed(2));
    this.el.classList.add('drive');
    clearTimeout(this.t);
    this.t = window.setTimeout(() => {
      this.el.classList.remove('drive');
      this.el.style.setProperty('--spd', '0');
      if (this.spdEl) this.spdEl.textContent = '0 km/h';
    }, 200);

    if (!this.items.length) {
      this.items = Array.from(this.el.querySelectorAll<HTMLElement>('.ti'));
      this.hud = this.el.querySelector('.hud b');
      this.spdEl = this.el.querySelector('.hud em');
    }

    let label = '';
    for (const it of this.items) {
      const on = p >= (it.offsetTop + 40) / this.el.offsetHeight;
      it.classList.toggle('on', on);
      if (on) label = it.dataset['label'] || label;
    }
    if (this.hud && this.hud.textContent !== (label || 'Départ')) this.hud.textContent = label || 'Départ';
    if (this.spdEl) this.spdEl.textContent = `${kmh} km/h`;
  }

  ngOnDestroy() { clearTimeout(this.t); }
}

/** Mouse parallax variables (--mx / --my) for the hero. */
@Directive({ selector: '[parallax]' })
export class Parallax {
  private el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  @HostListener('mousemove', ['$event']) m(e: MouseEvent) {
    const r = this.el.getBoundingClientRect();
    this.el.style.setProperty('--mx', String(((e.clientX - r.left) / r.width) * 2 - 1));
    this.el.style.setProperty('--my', String(((e.clientY - r.top) / r.height) * 2 - 1));
  }
  @HostListener('touchmove', ['$event']) t(e: TouchEvent) {
    const r = this.el.getBoundingClientRect(), p = e.touches[0];
    this.el.style.setProperty('--mx', String(Math.max(-1, Math.min(1, ((p.clientX - r.left) / r.width) * 2 - 1))));
    this.el.style.setProperty('--my', String(Math.max(-1, Math.min(1, ((p.clientY - r.top) / r.height) * 2 - 1))));
  }
  @HostListener('touchend') te() { this.l(); }
  @HostListener('mouseleave') l() { this.el.style.setProperty('--mx', '0'); this.el.style.setProperty('--my', '0'); }
}

/** Scroll parallax: element drifts vertically at its own speed (--py). */
@Directive({ selector: '[py]' })
export class Py implements OnInit {
  @Input('py') f = 0.1;
  private el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  ngOnInit() { this.s(); }
  @HostListener('window:scroll') s() {
    const r = this.el.getBoundingClientRect();
    this.el.style.setProperty('--py', (r.top + r.height / 2 - innerHeight / 2) * -this.f + 'px');
  }
}

/** Floating in space: scroll lag + tilt + gentle zero-g drift. */
const FLOATS = new Set<Float>();
let floatBound = false;
@Directive({ selector: '[float]' })
export class Float implements OnInit, OnDestroy {
  @Input('float') z: number | string = 1;
  private el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  ngOnInit() {
    FLOATS.add(this);
    this.el.classList.add('fl');
    this.el.style.setProperty('--z', String(Math.abs(+this.z || 1)));
    this.el.style.setProperty('--t', (7 + Math.random() * 4).toFixed(1) + 's');
    this.el.style.setProperty('--dly', '-' + (Math.random() * 6).toFixed(1) + 's');
    if (!floatBound) {
      floatBound = true;
      let q = false;
      const h = () => {
        if (q) return; q = true;
        requestAnimationFrame(() => { q = false; FLOATS.forEach(f => f.update()); });
      };
      addEventListener('scroll', h, { passive: true });
      addEventListener('resize', h);
    }
    this.update();
  }
  ngOnDestroy() { FLOATS.delete(this); }
  update() {
    const r = this.el.getBoundingClientRect(), vh = innerHeight;
    if (r.bottom < -250 || r.top > vh + 250) return;
    const c = (r.top + r.height / 2 - vh / 2) / vh, z = +this.z || 1;
    this.el.style.setProperty('--fy', (-c * 38 * Math.abs(z)).toFixed(1));
    this.el.style.setProperty('--rz', (c * 2.2 * Math.sign(z)).toFixed(2));
  }
}

/* ───────── types for interactive features ───────── */
export type ThemeId = 'electric' | 'solar' | 'aurora';
export interface CmdItem { id: string; icon: string; label: string; hint: string; action: () => void; }
export interface TermLine { cmd?: string; out: string; tone?: 'cyan' | 'warn' | 'ok' | 'dim'; }

@Component({
  selector: 'app-root',
  imports: [
    Bg3d, Cursor, Shots, SkillSphere,
    Tilt, Magnet, Spot, Reveal, Split, Scramble, Count, ScrollFill, Parallax, Py, Float,
  ],
  template: `
    <app-cursor/>
    <bg-3d [warp]="warp()" (sector)="onSector($event)"/>
    <div class="prog" [style.width.%]="prog()"></div>
    <div class="grain" aria-hidden="true"></div>

    <!-- LOADER -->
    <div class="loader" [class.done]="ready()">
      <div class="ld">
        <img class="ldimg"
             src="/projects/profile-1254.webp"
             srcset="/projects/img_1.png, /projects/profile-1254.webp 800w"
             sizes="min(340px, 80vw)"
             width="340" height="340"
             fetchpriority="high"
             alt="EML."/>
        <i><u [style.width.%]="pct()"></u></i>
        <small>INITIALIZING ORBIT · {{ pct() }}%</small>
      </div>
    </div>

    <!-- TOAST -->
    @if (toast()) {
      <div class="toast" role="status" aria-live="polite">{{ toast() }}</div>
    }

    <!-- COMMAND PALETTE (Ctrl+K / ⌘K) -->
    @if (cmdOpen()) {
      <div class="cmd-bg" (click)="closeCmd()">
        <div class="cmd" (click)="$event.stopPropagation()" role="dialog" aria-label="Palette de commandes">
          <div class="cmd-hd">
            <span class="cmd-ico">⌘</span>
            <input
              #cmdInput
              type="text"
              placeholder="Rechercher une section, action, thème..."
              [value]="cmdQuery()"
              (input)="cmdQuery.set($any($event.target).value); cmdIdx.set(0)"
              (keydown)="onCmdKey($event)"/>
            <button class="cmd-esc" (click)="closeCmd()">ESC</button>
          </div>
          <div class="cmd-list">
            @for (item of filteredCmds(); track item.id; let i = $index) {
              <button
                class="cmd-it"
                [class.on]="i === cmdIdx()"
                (mouseenter)="cmdIdx.set(i)"
                (click)="runCmd(item)">
                <i class="ci">{{ item.icon }}</i>
                <span class="cl">{{ item.label }}</span>
                <small class="ch-k">{{ item.hint }}</small>
              </button>
            } @empty {
              <p class="cmd-empty">Aucune commande trouvée.</p>
            }
          </div>
        </div>
      </div>
    }

    <!-- FLOATING SPACE TELEMETRY HUD -->
    <aside class="tele" [class.show]="ready()" [style.--sec]="sector().accent" aria-label="Télémétrie spatiale">
      <span class="t-dot"></span>
      <div>
        <b>{{ sector().name }}</b>
        <small>{{ sector().dist }} · {{ sector().pct }}%</small>
      </div>
      <div class="t-bar"><i [style.width.%]="sector().pct"></i></div>
    </aside>

    <!-- NAV -->
    <header class="nav">
      <div class="pill">
        <a href="#top" class="logo" (click)="closeMenu()">
          <span class="av"><img src="/projects/avatar-512.webp" width="40" height="40" alt=""/></span>EML<span>.</span>
        </a>
        <nav>
          @for (l of links; track l.id) {
            <a [href]="'#' + l.id" [class.on]="active() === l.id">{{ l.t }}</a>
          }
          <a class="dl" href="/projects/El_Makhtar_Laarif_cv.pdf" download="El_Makhtar_Laarif_cv.pdf">CV ↓</a>
          <button class="ico-btn" (click)="cycleTheme()" data-cursor="THÈME" [attr.aria-label]="'Changer de thème (' + theme() + ')'" title="Changer de thème">
            <span [class]="'tdot ' + theme()"></span>
          </button>
          <button class="ico-btn" [class.on]="warp()" (click)="toggleWarp()" data-cursor="WARP" aria-label="Warp Speed" title="Warp Speed (Ctrl+Shift+W)">⚡</button>
          <button class="kbd-btn" (click)="openCmd()" data-cursor="⌘K" aria-label="Ouvrir la palette de commandes">⌘K</button>
          <a href="#contact" class="cta" magnet>Contact</a>
        </nav>
        <button class="burger" [class.open]="menu()" (click)="toggleMenu()" [attr.aria-expanded]="menu()" aria-label="Menu"><i></i><i></i></button>
      </div>

      <div class="mnav" [class.open]="menu()" (click)="closeMenu()">
        @for (l of links; track l.id; let i = $index) {
          <a [href]="'#' + l.id" [class.on]="active() === l.id" [style.--i]="i">{{ l.t }}</a>
        }
        <a class="dl" [style.--i]="4" href="/projects/El_Makhtar_Laarif_cv.pdf" download="El_Makhtar_Laarif_cv.pdf">↓ Télécharger mon CV</a>
        <div class="m-tools" [style.--i]="5" (click)="$event.stopPropagation()">
          <button class="m-chip" (click)="cycleTheme()">● {{ theme() }}</button>
          <button class="m-chip" [class.on]="warp()" (click)="toggleWarp()">⚡ Warp</button>
          <button class="m-chip" (click)="closeMenu(); openCmd()">⌘K Menu</button>
        </div>
        <a href="#contact" class="cta" [style.--i]="6">Contact</a>
      </div>
    </header>

    <main id="top" [class.go]="ready()" [class.warp]="warp()">
      <!-- HERO -->
      <section class="hero" parallax>
        <div class="htxt">
          <div class="tag">
            <i></i>
            <span>Disponible · Projets &amp; opportunités</span>
            <span class="sep">·</span>
            <span class="clk">{{ clock() }} MA</span>
          </div>
          <h1 class="mega">
            <span class="ln"><span>El Makhtar</span></span>
            <span class="ln"><span class="grad">Laarif</span></span>
          </h1>
          <p class="role">&gt; {{ typed() }}<b class="caret"></b></p>
          <p class="sub">Je conçois des applications web performantes — de l’API Java à l’interface Angular, jusqu’aux agents IA.</p>
          <div class="btns">
            <a class="btn" href="#projects" magnet>Voir mes projets</a>
            <a class="btn cv" href="/projects/El_Makhtar_Laarif_cv.pdf" download="El_Makhtar_Laarif_cv.pdf" magnet>↓ Télécharger mon CV</a>
            <a class="btn ghost" href="https://github.com/ELMAKHTARLAARIF" target="_blank" magnet>GitHub ↗</a>
          </div>
          <div class="hero-hints">
            <button class="hint-chip" (click)="openCmd()">Appuie sur <kbd>Ctrl</kbd>+<kbd>K</kbd> pour naviguer vite</button>
            <button class="hint-chip" [class.on]="warp()" (click)="toggleWarp()">⚡ {{ warp() ? 'Couper Warp' : 'Mode Warp' }}</button>
          </div>
        </div>
        <div class="scene">
          <div class="orb-ring r1" aria-hidden="true"></div>
          <div class="orb-ring r2" aria-hidden="true"></div>
          <div class="photo" data-cursor="EML.">
            <img src="/projects/profile-800.webp"
                 srcset="/projects/img_1.png, /projects/profile-1254.webp 900w"
                 sizes="(max-width: 860px) 300px, 380px"
                 width="380" height="475"
                 fetchpriority="high"
                 alt="El Makhtar Laarif"/>
          </div>
        </div>
        <div class="scrollhint"><span>scroll</span><i></i></div>
      </section>

      <!-- MARQUEE -->
      <div class="marq">
        <div class="row">@for (k of [1, 2]; track k) { <span>{{ m1 }}</span> }</div>
        <div class="row rev">@for (k of [1, 2]; track k) { <span>{{ m2 }}</span> }</div>
      </div>

      <!-- 01 · ABOUT -->
      <section id="about" class="sec">
        <div class="sech"><span class="eyebrow" scramble>01 / about</span><h2><span split>À propos</span></h2></div>
        <div class="float-grid">
          <div class="fc b-intro" style="--z:1.1;--t:8s;--dly:0s;--r0:-.5deg;--r1:.7deg">
            <div class="glass" spot reveal="left">
              <p class="lead">Développeur Full Stack formé à <b>YouCode (UM6P)</b>, passionné par les technologies web et la création de solutions numériques performantes. Motivé, rigoureux et orienté résultats, je mets mes compétences au service de projets innovants.</p>
            </div>
          </div>

          <div class="fc b-code" style="--z:1.7;--t:9.5s;--dly:-2s;--r0:.9deg;--r1:-.6deg">
            <div class="glass code" spot tilt reveal="right">
              <div class="dots">
                <i></i><i></i><i></i>
                <span>{{ termMode() ? 'eml-os ~ zsh' : 'profile.ts' }}</span>
                <button class="t-switch" (click)="termMode.set(!termMode()); $event.stopPropagation()">
                  {{ termMode() ? '{ } code' : '>_ terminal' }}
                </button>
              </div>
              @if (!termMode()) {
                <pre [innerHTML]="code"></pre>
              } @else {
                <div class="term" (click)="$event.stopPropagation()">
                  <div class="t-log">
                    @for (ln of termLogs(); track $index) {
                      @if (ln.cmd) { <div class="t-cmd"><b>$</b> {{ ln.cmd }}</div> }
                      <div [class]="'t-out ' + (ln.tone || '')">{{ ln.out }}</div>
                    }
                  </div>
                  <div class="t-hints">
                    @for (h of termHints; track h) {
                      <button (click)="runTerm(h)">{{ h }}</button>
                    }
                  </div>
                  <form class="t-in" (submit)="runTerm(termInput()); $event.preventDefault()">
                    <b>$</b>
                    <input
                      type="text"
                      placeholder="Tape une commande..."
                      [value]="termInput()"
                      (input)="termInput.set($any($event.target).value)"/>
                  </form>
                </div>
              }
            </div>
          </div>

          <div class="b-stats">
            <div class="fc" style="--z:1.3;--t:6.5s;--dly:-1s;--r0:-1deg;--r1:1deg"><div class="glass st" spot tilt reveal="zoom"><b [count]="3">0</b>projets</div></div>
            <div class="fc" style="--z:.8;--t:7.5s;--dly:-3s;--r0:1deg;--r1:-1deg"><div class="glass st" spot tilt reveal="zoom" style="--d:.08s"><b [count]="24" countSuffix="+">0</b>repos GitHub</div></div>
            <div class="fc" style="--z:1.5;--t:6s;--dly:-2s;--r0:-.8deg;--r1:.8deg"><div class="glass st" spot tilt reveal="zoom" style="--d:.16s"><b [count]="10" countSuffix="+">0</b>technos</div></div>
            <div class="fc" style="--z:1;--t:8s;--dly:-4s;--r0:.8deg;--r1:-1deg"><div class="glass st" spot tilt reveal="zoom" style="--d:.24s"><b [count]="1">0</b>stage PFA</div></div>
          </div>

          <div class="fc b-loc" style="--z:1.4;--t:7s;--dly:-1.5s;--r0:.6deg;--r1:-.8deg">
            <div class="glass" spot reveal><span class="pin"><i></i></span><div><b>Youssoufia, Maroc 🇲🇦</b><small>Formation YouCode · UM6P · {{ clock() }}</small></div></div>
          </div>

          <div class="fc b-lang" style="--z:.9;--t:9s;--dly:-5s;--r0:-.6deg;--r1:.6deg">
            <div class="glass" spot reveal style="--d:.1s"><b>Langues</b><div class="pills"><span>Amazigh</span><span>Arabe</span><span>Français A2</span><span>Anglais A2</span></div></div>
          </div>

          <div class="fc b-cv" style="--z:1.2;--t:7.5s;--dly:-2.5s;--r0:.7deg;--r1:-.7deg">
            <a class="glass" spot reveal style="--d:.2s" href="/projects/El_Makhtar_Laarif_cv.pdf" download="El_Makhtar_Laarif_cv.pdf"><b>Télécharger mon CV</b><small>PDF · 1 page</small><span class="arr">↓</span></a>
          </div>
        </div>
      </section>

      <!-- 02 · SKILLS -->
      <section id="skills" class="sec">
        <div class="sech"><span class="eyebrow" scramble>02 / skills</span><h2><span split>Compétences</span></h2></div>
        <div class="skgrid">
          <div class="sphere" reveal="zoom" float="0.7">
            <skill-sphere (pick)="onSkillPick($event)"/>
            <p class="mut">Survole ou glisse la constellation — clique un skill pour le localiser.</p>
          </div>
          <div class="groups">
            @for (g of skills; track g.t; let i = $index) {
              <div class="glass sk" spot reveal [float]="i % 2 ? -1.1 : 1.1" [style.--d]="i * 0.07 + 's'">
                <h3><i>{{ g.i }}</i>{{ g.t }}</h3>
                <div class="pills">
                  @for (s of g.l; track s) {
                    <span [class.hit]="activeSkill() && (s.toLowerCase() === activeSkill().toLowerCase() || (activeSkill() === 'Tailwind' && s === 'Tailwind CSS') || (activeSkill() === 'React' && s === 'React JS'))">{{ s }}</span>
                  }
                </div>
              </div>
            }
          </div>
        </div>
      </section>

      <!-- 03 · PROJECTS -->
      <section id="projects" class="sec wide">
        <div class="sech p-head">
          <div>
            <span class="eyebrow" scramble>03 / work</span>
            <h2><span split>Projets</span></h2>
          </div>
          <div class="p-filters" role="tablist" aria-label="Filtrer par stack">
            <button [class.on]="projFilter() === 'all'" (click)="projFilter.set('all')">Tous (3)</button>
            <button [class.on]="projFilter() === 'laravel'" (click)="projFilter.set('laravel')">Laravel</button>
            <button [class.on]="projFilter() === 'js'" (click)="projFilter.set('js')">JavaScript</button>
            <button [class.on]="projFilter() === 'java'" (click)="projFilter.set('java')">Java EE</button>
          </div>
        </div>

        @if (projFilter() === 'all' || projFilter() === 'laravel') {
          <article class="chap" reveal="flip">
            <div class="ch">
              <span class="num" [py]="0.12">01</span>
              <div>
                <h3>Restaurant Management</h3><span class="badge">▣ 10 Captures</span>
                <p>Application web pour un restaurant gastronomique, avec deux espaces bien séparés : un site client (accueil, carte, panier, réservation en ligne, suivi des commandes) et un tableau de bord administrateur (statistiques, commandes, réservations, gestion de la carte et des clients).</p>
                <div class="pills"><span>Laravel</span><span>PHP</span><span>Blade</span><span>Tailwind CSS</span><span>MySQL</span><span>Stripe</span></div>
                <a class="lnk" href="https://github.com/ELMAKHTARLAARIF/Gestion_restaurant" target="_blank" magnet>Voir le code ↗</a>
              </div>
            </div>
            <h4 class="sub"><span>Espace client</span> site public</h4>
            <shots [list]="rsClient" float="0.6"/>
            <h4 class="sub admin"><span>Espace administrateur</span> dashboard sécurisé</h4>
            <shots [list]="rsAdmin" float="-0.6"/>
          </article>
        }

        @if (projFilter() === 'all' || projFilter() === 'js') {
          <article class="chap" reveal="flip">
            <div class="ch">
              <span class="num" [py]="0.12">02</span>
              <div>
                <h3>Virtual Workspace</h3><span class="badge">▣ 4 Captures</span>
                <p>Application web interactive de gestion du personnel : plan d’étage, affectation des collaborateurs aux salles selon leur rôle, profils avec expériences, validation des champs et sauvegarde dans le localStorage.</p>
                <div class="pills"><span>HTML</span><span>CSS</span><span>JavaScript ES6</span><span>localStorage</span></div>
                <a class="lnk" href="https://github.com/ELMAKHTARLAARIF/Virtual_Workspace" target="_blank" magnet>Voir le code ↗</a>
              </div>
            </div>
            <shots [list]="ws" float="0.6"/>
          </article>
        }

        @if (projFilter() === 'all' || projFilter() === 'java') {
          <article class="chap" reveal="flip">
            <div class="ch">
              <span class="num" [py]="0.12">03</span>
              <div>
                <h3>Clinic Manager</h3><span class="badge">▣ 4 Captures</span>
                <p>Application Java EE de gestion de clinique avec trois espaces (admin, médecin, patient) : dashboard, médecins, patients, spécialités, départements, disponibilités et prise de rendez-vous.</p>
                <div class="pills"><span>Java</span><span>JSP · JSTL</span><span>Servlets</span><span>Hibernate</span><span>PostgreSQL</span><span>Maven</span></div>
                <a class="lnk" href="https://github.com/ELMAKHTARLAARIF/clinic-manager" target="_blank" magnet>Voir le code ↗</a>
              </div>
            </div>
            <shots [list]="cl" float="-0.6"/>
          </article>
        }
      </section>

      <!-- 04 · JOURNEY (a road, a car with turbo flame + speedometer) -->
      <section id="journey" class="sec">
        <div class="sech"><span class="eyebrow" scramble>04 / journey</span><h2><span split>Parcours</span></h2></div>
        <div class="tl" scrollFill>
          <div class="road"><i class="dash"></i><i class="lit"></i></div>
          <span class="start">DÉPART</span>
          <div class="car" aria-hidden="true">
            <span class="flame"></span>
            <span class="beam"></span>
            <svg viewBox="0 0 40 80" width="40" height="80">
              <defs><linearGradient id="cb" x1="0" x2="1"><stop offset="0" stop-color="#22d3ee"/><stop offset=".55" stop-color="#2f6bff"/><stop offset="1" stop-color="#1a3cb0"/></linearGradient></defs>
              <rect x=".5" y="14" width="5" height="14" rx="2" fill="#05060a" stroke="#3a4260"/><rect x="34.5" y="14" width="5" height="14" rx="2" fill="#05060a" stroke="#3a4260"/>
              <rect x=".5" y="52" width="5" height="14" rx="2" fill="#05060a" stroke="#3a4260"/><rect x="34.5" y="52" width="5" height="14" rx="2" fill="#05060a" stroke="#3a4260"/>
              <rect x="5" y="5" width="30" height="72" rx="13" fill="url(#cb)"/>
              <rect x="6" y="0" width="28" height="4" rx="2" fill="#0a1020"/>
              <rect x="17.2" y="5" width="2" height="72" fill="#ff7a45"/><rect x="20.8" y="5" width="2" height="72" fill="#ff7a45"/>
              <path d="M9 52 Q20 45 31 52 L29 62 Q20 65 11 62Z" fill="#070b18" stroke="#7ee8fa" stroke-opacity=".5"/>
              <rect x="10" y="30" width="20" height="21" rx="5" fill="#0d1430"/>
              <path d="M10 25 Q20 21 30 25 L29 30 L11 30Z" fill="#070b18"/>
              <rect x="1" y="46" width="5" height="3" rx="1" fill="#1a3cb0"/><rect x="34" y="46" width="5" height="3" rx="1" fill="#1a3cb0"/>
              <ellipse class="hl" cx="11" cy="74" rx="4" ry="2.2" fill="#fff"/><ellipse class="hl" cx="29" cy="74" rx="4" ry="2.2" fill="#fff"/>
              <rect class="tail" x="8" y="6" width="7" height="3" rx="1.5"/><rect class="tail" x="25" y="6" width="7" height="3" rx="1.5"/>
            </svg>
            <span class="hud"><b>Départ</b><em>0 km/h</em></span>
          </div>
          @for (e of timeline; track e.t; let i = $index) {
            <div class="ti" [class.r]="i % 2" [reveal]="i % 2 ? 'right' : 'left'" [attr.data-label]="e.y + ' · ' + e.c">
              <i></i><span class="sign">{{ e.c }}</span>
              <div class="glass" spot [float]="i % 2 ? -0.8 : 0.8"><small>{{ e.d }}</small><h3>{{ e.t }}</h3><p>{{ e.s }}</p></div>
            </div>
          }
        </div>
        <a class="finish" href="#contact" reveal magnet float="0.5"><span class="chk"></span>Prochaine destination : <b>ton projet</b> →</a>
      </section>

      <!-- 05 · CONTACT -->
      <section id="contact" class="sec center">
        <div class="blob"></div>
        <p class="mut" reveal>Un projet, un stage, une idée ?</p>
        <h2 class="giant" reveal="zoom" float="0.5">@for (c of letters; track $index) { <span class="gl" [style.--i]="$index">{{ c }}</span> }<span class="gl grad">.</span></h2>
        <div class="btns" reveal style="--d:.15s">
          <button class="btn" magnet data-cursor="COPIER" (click)="copy()">{{ copied() ? 'Copié ✔' : 'mokhtarlaarif54@gmail.com' }}</button>
          <a class="btn cv" magnet href="/projects/El_Makhtar_Laarif_cv.pdf" download="El_Makhtar_Laarif_cv.pdf">↓ Télécharger mon CV</a>
          <a class="btn ghost" magnet href="https://linkedin.com/in/laarif-el-makhtar" target="_blank">LinkedIn ↗</a>
          <a class="btn ghost" magnet href="tel:+212670983477">+212 670 983 477</a>
        </div>
        <footer>
          <span>© 2026 El Makhtar Laarif · Youssoufia, Maroc · Angular &amp; Three.js</span>
          <a href="#top" class="totop" magnet aria-label="Retour en haut">↑</a>
        </footer>
      </section>
    </main>
  `,
})
export class App implements OnDestroy {
  private zone = inject(NgZone);
  private cmdInput = viewChild<ElementRef<HTMLInputElement>>('cmdInput');
  private timers: ReturnType<typeof setInterval>[] = [];
  private toastTid?: ReturnType<typeof setTimeout>;
  private readyTid?: ReturnType<typeof setTimeout>;
  private skillTid?: ReturnType<typeof setTimeout>;
  private cleanupFns: (() => void)[] = [];

  /* core UI state */
  menu = signal(false);
  pct = signal(0);
  ready = signal(false);
  prog = signal(0);
  copied = signal(false);
  typed = signal('');
  active = signal('');
  toast = signal('');

  /* creative upgrades state */
  warp = signal(false);
  theme = signal<ThemeId>('electric');
  sector = signal<SpaceSector>({ name: 'ORBITE TERRESTRE', dist: '0.00 UA', accent: '#22d3ee', pct: 0 });
  clock = signal('');
  activeSkill = signal('');
  projFilter = signal<'all' | 'laravel' | 'js' | 'java'>('all');

  /* command palette */
  cmdOpen = signal(false);
  cmdQuery = signal('');
  cmdIdx = signal(0);

  /* interactive terminal */
  termMode = signal(false);
  termInput = signal('');
  termLogs = signal<TermLine[]>([
    { out: 'EML OS v2.6 — tape "help" ou clique sur une commande ci-dessous.', tone: 'dim' },
  ]);
  termHints = ['whoami', 'stack', 'ai', 'projects', 'contact', 'warp', 'theme', 'clear'];

  links = [
    { id: 'about', t: 'À propos' },
    { id: 'skills', t: 'Skills' },
    { id: 'projects', t: 'Projets' },
    { id: 'journey', t: 'Parcours' },
  ];
  themes: { id: ThemeId; name: string; dot: string }[] = [
    { id: 'electric', name: 'Electric Night', dot: '#22d3ee' },
    { id: 'solar', name: 'Solar Flare', dot: '#ff7a45' },
    { id: 'aurora', name: 'Aurora', dot: '#34d399' },
  ];
  letters = 'Parlons-en'.split('');
  m1 = 'JAVA ✦ ANGULAR ✦ SPRING BOOT ✦ LARAVEL ✦ .NET ✦ POSTGRESQL ✦ DOCKER ✦ TAILWIND ✦ ';
  m2 = 'SPRING AI ✦ RAG ✦ LANGCHAIN ✦ MCP ✦ PGVECTOR ✦ AGENTS IA ✦ LLM ✦ GIT ✦ ';
  roles = [
    'Développeur Full Stack',
    'Java · Spring Boot · Angular',
    'Laravel · PHP · Tailwind',
    '.NET · SaaS',
    'IA générative · RAG · MCP',
  ];
  skills = [
    { i: '🎨', t: 'Front-End', l: ['HTML', 'CSS', 'Tailwind CSS', 'JavaScript', 'React JS', 'Angular'] },
    { i: '⚙️', t: 'Back-End', l: ['Java', 'JEE', 'Spring Boot', 'PHP', 'Laravel', '.NET'] },
    { i: '🤖', t: 'IA & IA générative', l: ['LLM', 'Prompt Engineering', 'Spring AI', 'LangChain', 'RAG', 'Agentic RAG', 'Embeddings', 'pgvector', 'Agents IA', 'MCP'] },
    { i: '🗄️', t: 'Bases de données', l: ['SQL Server', 'MySQL', 'PostgreSQL'] },
    { i: '🧰', t: 'Outils', l: ['Git', 'GitHub', 'Linux', 'Docker', 'Jira', 'Figma', 'CI', 'CD'] },
    { i: '🧭', t: 'Concepts & méthodes', l: ['POO', 'MVC', 'MVVM', 'Agile', 'Scrum'] },
  ];
  code = `<i class="k">const</i> <i class="v">elMakhtar</i> = &#123;
  <i class="p">role</i>: <i class="s">'Full Stack Developer'</i>,
  <i class="p">school</i>: <i class="s">'YouCode · UM6P'</i>,
  <i class="p">stack</i>: [<i class="s">'Java'</i>, <i class="s">'Angular'</i>, <i class="s">'Laravel'</i>, <i class="s">'.NET'</i>],
  <i class="p">ai</i>: [<i class="s">'Spring AI'</i>, <i class="s">'RAG'</i>, <i class="s">'MCP'</i>],
  <i class="p">based</i>: <i class="s">'Youssoufia, Maroc 🇲🇦'</i>,
  <i class="p">learning</i>: <i class="s">'AI Agents'</i>,
  <i class="p">coffee</i>: <i class="k">Infinity</i>,
&#125;;`;

  rsClient = [
    { src: '/projects/rs-c1.jpg', cap: 'Accueil' },
    { src: '/projects/rs-c2.jpg', cap: 'La carte — filtres, recherche et panier' },
    { src: '/projects/rs-c3.jpg', cap: 'Réservation de table en ligne' },
    { src: '/projects/rs-c4.jpg', cap: 'Suivi des commandes en temps réel' },
    { src: '/projects/rs-c5.jpg', cap: 'Connexion client' },
  ];
  rsAdmin = [
    { src: '/projects/rs-a1.jpg', cap: 'Tableau de bord & statistiques' },
    { src: '/projects/rs-a2.jpg', cap: 'Gestion des commandes (pipeline)' },
    { src: '/projects/rs-a3.jpg', cap: 'Gestion des réservations' },
    { src: '/projects/rs-a4.jpg', cap: 'Ajout d’un plat à la carte' },
    { src: '/projects/rs-a5.jpg', cap: 'Gestion des clients' },
  ];
  ws = [
    { src: '/projects/ws-1.jpg', cap: 'Plan d’étage & membres non affectés' },
    { src: '/projects/ws-2.jpg', cap: 'Affectation à une salle selon le rôle' },
    { src: '/projects/ws-3.jpg', cap: 'Détails du profil et expériences' },
    { src: '/projects/ws-4.jpg', cap: 'Ajout d’un nouveau collaborateur' },
  ];
  cl = [
    { src: '/projects/cl-2.jpg', cap: 'Dashboard administrateur' },
    { src: '/projects/cl-1.jpg', cap: 'Connexion' },
    { src: '/projects/cl-3.jpg', cap: 'Gestion des médecins' },
    { src: '/projects/cl-4.jpg', cap: 'Espace médecin' },
  ];
  timeline = [
    { y: '2023', c: 'El Guerdane', d: '2023 – 2024 · El Guerdane', t: 'Lycée Al Irfane', s: 'Baccalauréat Sciences Physiques.' },
    { y: '2024', c: 'Agadir', d: '2024 – 2025 · Agadir', t: 'Faculté Ibn Zohr', s: '1ʳᵉ année en Électronique et Systèmes.' },
    { y: '2025', c: 'Youssoufia', d: '2025 – en cours · Youssoufia', t: 'YouCode — UM6P', s: 'Formation Développeur Full Stack.' },
    { y: '2026', c: 'Rabat', d: '05/2026 – 07/2026 · Rabat', t: 'Stage PFA — Ibn Maroc Holding', s: 'Développeur Full Stack .NET sur NIDAM, plateforme SaaS centralisée, sécurisée et évolutive pour la gestion des dossiers clients.' },
  ];

  readonly allCommands: CmdItem[] = [
    { id: 'about', icon: '01', label: 'Aller à À propos', hint: 'Section', action: () => this.jump('about') },
    { id: 'skills', icon: '02', label: 'Aller à Compétences', hint: 'Section', action: () => this.jump('skills') },
    { id: 'projects', icon: '03', label: 'Aller à Projets', hint: 'Section', action: () => this.jump('projects') },
    { id: 'journey', icon: '04', label: 'Aller à Parcours', hint: 'Section', action: () => this.jump('journey') },
    { id: 'contact', icon: '05', label: 'Aller à Contact', hint: 'Section', action: () => this.jump('contact') },
    { id: 'copy', icon: '✉', label: 'Copier mon email', hint: 'mokhtarlaarif54@gmail.com', action: () => this.copy() },
    { id: 'cv', icon: '↓', label: 'Télécharger mon CV (PDF)', hint: '1 page', action: () => this.downloadCv() },
    { id: 'github', icon: '↗', label: 'Ouvrir GitHub', hint: 'ELMAKHTARLAARIF', action: () => window.open('https://github.com/ELMAKHTARLAARIF', '_blank') },
    { id: 'linkedin', icon: 'in', label: 'Ouvrir LinkedIn', hint: 'laarif-el-makhtar', action: () => window.open('https://linkedin.com/in/laarif-el-makhtar', '_blank') },
    { id: 'warp', icon: '⚡', label: 'Activer / couper Warp Speed', hint: 'Ctrl+Shift+W', action: () => this.toggleWarp() },
    { id: 'th-el', icon: '●', label: 'Thème : Electric Night', hint: 'Cyan / Bleu', action: () => this.setTheme('electric') },
    { id: 'th-so', icon: '●', label: 'Thème : Solar Flare', hint: 'Orange / Or', action: () => this.setTheme('solar') },
    { id: 'th-au', icon: '●', label: 'Thème : Aurora', hint: 'Émeraude / Teal', action: () => this.setTheme('aurora') },
  ];

  filteredCmds = computed(() => {
    const q = this.cmdQuery().trim().toLowerCase();
    if (!q) return this.allCommands;
    return this.allCommands.filter(c => c.label.toLowerCase().includes(q) || c.hint.toLowerCase().includes(q));
  });

  constructor() {
    // auto-focus command palette input when opened
    effect(() => {
      this.cmdInput()?.nativeElement.focus();
    });

    // restore saved theme
    try {
      const saved = localStorage.getItem('eml-theme') as ThemeId | null;
      if (saved && ['electric', 'solar', 'aurora'].includes(saved)) this.setTheme(saved, false);
    } catch {}

    // loader progress
    const loadId = setInterval(() => {
      this.pct.update(p => Math.min(100, p + 5 + ((Math.random() * 6) | 0)));
      if (this.pct() >= 100) {
        clearInterval(loadId);
        this.readyTid = setTimeout(() => this.ready.set(true), 240);
      }
    }, 55);
    this.timers.push(loadId);

    // live Morocco local clock
    const fmt = new Intl.DateTimeFormat('fr-FR', {
      timeZone: 'Africa/Casablanca', hour: '2-digit', minute: '2-digit', second: '2-digit',
    });
    const tickClock = () => this.clock.set(fmt.format(new Date()));
    tickClock();
    this.timers.push(setInterval(tickClock, 1000));

    // typing role loop
    let ri = 0, ci = 0, del = false;
    this.timers.push(setInterval(() => {
      const w = this.roles[ri];
      ci += del ? -1 : 1;
      this.typed.set(w.slice(0, Math.min(ci, w.length)));
      if (!del && ci === w.length) { del = true; ci += 14; }
      else if (del && ci <= 0) { del = false; ri = (ri + 1) % this.roles.length; }
    }, 68));

    // scroll progress & active section (outside Angular for 60fps)
    this.zone.runOutsideAngular(() => {
      const onScroll = () => {
        const p = (scrollY / Math.max(1, document.body.scrollHeight - innerHeight)) * 100;
        let a = '';
        for (const l of this.links) {
          const el = document.getElementById(l.id);
          if (el && el.getBoundingClientRect().top < innerHeight * 0.45) a = l.id;
        }
        this.zone.run(() => {
          this.prog.set(p);
          if (a !== this.active()) this.active.set(a);
        });
      };
      addEventListener('scroll', onScroll, { passive: true });
      this.cleanupFns.push(() => removeEventListener('scroll', onScroll));

      // global mouse parallax variables
      const root = document.documentElement;
      let q = false, px = 0, py = 0;
      const push = () => { q = false; root.style.setProperty('--mx', String(px)); root.style.setProperty('--my', String(py)); };
      const set = (x: number, y: number) => {
        px = +(x / innerWidth * 2 - 1).toFixed(3);
        py = +(y / innerHeight * 2 - 1).toFixed(3);
        if (!q) { q = true; requestAnimationFrame(push); }
      };
      const onMv = (e: MouseEvent) => set(e.clientX, e.clientY);
      const onTm = (e: TouchEvent) => set(e.touches[0].clientX, e.touches[0].clientY);
      addEventListener('mousemove', onMv, { passive: true });
      addEventListener('touchmove', onTm, { passive: true });
      this.cleanupFns.push(() => {
        removeEventListener('mousemove', onMv);
        removeEventListener('touchmove', onTm);
      });
    });
  }

  /* ── helpers & actions ── */
  notify(msg: string) {
    this.toast.set(msg);
    clearTimeout(this.toastTid);
    this.toastTid = setTimeout(() => this.toast.set(''), 2200);
  }

  onSector(s: SpaceSector) { this.sector.set(s); }

  onSkillPick(word: string) {
    this.activeSkill.set(word);
    this.notify(`Skill sélectionné : ${word}`);
    clearTimeout(this.skillTid);
    this.skillTid = setTimeout(() => { if (this.activeSkill() === word) this.activeSkill.set(''); }, 3200);
  }

  setTheme(id: ThemeId, toast = true) {
    this.theme.set(id);
    document.documentElement.dataset['theme'] = id;
    try { localStorage.setItem('eml-theme', id); } catch {}
    if (toast) this.notify(`Thème : ${this.themes.find(t => t.id === id)?.name}`);
  }

  cycleTheme() {
    const order: ThemeId[] = ['electric', 'solar', 'aurora'];
    const next = order[(order.indexOf(this.theme()) + 1) % order.length];
    this.setTheme(next);
  }

  toggleWarp() {
    const on = !this.warp();
    this.warp.set(on);
    this.notify(on ? '⚡ Warp Speed ENGAGÉ' : 'Warp Speed désactivé');
  }

  jump(id: string) {
    this.closeCmd();
    this.closeMenu();
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  }

  downloadCv() {
    const a = document.createElement('a');
    a.href = '/projects/El_Makhtar_Laarif_cv.pdf';
    a.download = 'El_Makhtar_Laarif_cv.pdf';
    a.click();
    this.notify('Téléchargement du CV lancé ↓');
  }

  /* ── command palette ── */
  openCmd() {
    this.cmdQuery.set('');
    this.cmdIdx.set(0);
    this.cmdOpen.set(true);
    document.body.classList.add('lock');
  }
  closeCmd() {
    if (!this.cmdOpen()) return;
    this.cmdOpen.set(false);
    if (!this.menu()) document.body.classList.remove('lock');
  }
  runCmd(item?: CmdItem) {
    if (!item) return;
    this.closeCmd();
    item.action();
  }
  onCmdKey(e: KeyboardEvent) {
    const list = this.filteredCmds();
    if (e.key === 'ArrowDown') { e.preventDefault(); this.cmdIdx.update(i => (i + 1) % Math.max(1, list.length)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); this.cmdIdx.update(i => (i - 1 + Math.max(1, list.length)) % Math.max(1, list.length)); }
    else if (e.key === 'Enter') { e.preventDefault(); this.runCmd(list[this.cmdIdx()]); }
  }

  /* ── interactive terminal ── */
  runTerm(raw: string) {
    const cmd = raw.trim().toLowerCase();
    if (!cmd) return;
    this.termInput.set('');
    if (cmd === 'clear') { this.termLogs.set([{ out: 'Console effacée.', tone: 'dim' }]); return; }

    const map: Record<string, TermLine> = {
      help: { out: 'Commandes : whoami · stack · ai · projects · contact · warp · theme · cv · clear', tone: 'cyan' },
      whoami: { out: 'El Makhtar Laarif — Full Stack Dev @ YouCode (UM6P), Youssoufia 🇲🇦', tone: 'ok' },
      stack: { out: 'Java / Spring Boot · Angular · Laravel / PHP · .NET · PostgreSQL · Docker', tone: 'cyan' },
      ai: { out: 'Spring AI · LangChain · RAG · Agentic RAG · pgvector · MCP · Agents IA', tone: 'warn' },
      projects: { out: '01 Restaurant Management · 02 Virtual Workspace · 03 Clinic Manager', tone: 'cyan' },
      contact: { out: 'mokhtarlaarif54@gmail.com · +212 670 983 477', tone: 'ok' },
      warp: { out: this.warp() ? 'Warp désactivé.' : '⚡ Warp Speed ENGAGÉ !', tone: 'warn' },
      theme: { out: 'Changement de thème appliqué.', tone: 'ok' },
      cv: { out: 'Téléchargement de El_Makhtar_Laarif_cv.pdf...', tone: 'ok' },
    };

    if (cmd === 'warp') this.toggleWarp();
    if (cmd === 'theme') this.cycleTheme();
    if (cmd === 'cv') this.downloadCv();

    const reply = map[cmd] ?? { out: `Commande inconnue: "${cmd}" (essaie "help")`, tone: 'warn' as const };
    this.termLogs.update(l => [...l.slice(-5), { cmd, ...reply }]);
  }

  /* ── menu & global shortcuts ── */
  toggleMenu() { this.menu.update(v => !v); document.body.classList.toggle('lock', this.menu()); }
  closeMenu() { if (this.menu()) { this.menu.set(false); if (!this.cmdOpen()) document.body.classList.remove('lock'); } }

  @HostListener('window:keydown', ['$event'])
  onKey(e: KeyboardEvent) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      this.cmdOpen() ? this.closeCmd() : this.openCmd();
    } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'w') {
      e.preventDefault();
      this.toggleWarp();
    } else if (e.key === 'Escape') {
      this.closeCmd();
      this.closeMenu();
    }
  }

  @HostListener('window:resize') rs() { if (innerWidth > 900) this.closeMenu(); }

  copy() {
    navigator.clipboard?.writeText('mokhtarlaarif54@gmail.com');
    this.copied.set(true);
    this.notify('Email copié : mokhtarlaarif54@gmail.com ✔');
    setTimeout(() => this.copied.set(false), 1800);
  }

  ngOnDestroy() {
    this.timers.forEach(clearInterval);
    clearTimeout(this.toastTid);
    clearTimeout(this.readyTid);
    clearTimeout(this.skillTid);
    this.cleanupFns.forEach(fn => fn());
  }
}
