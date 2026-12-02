import { Component, Directive, ElementRef, HostListener, Input, NgZone, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { Bg3d } from './hero3d';
import { Cursor, Shots, SkillSphere } from './widgets';

/* ───────── directives: every one is a small reusable animation ───────── */
@Directive({ selector: '[tilt]' })
export class Tilt {
  private el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  @Input('tilt') amp: number | string = 14;
  @HostListener('mousemove', ['$event']) m(e: MouseEvent) {
    const r = this.el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5, a = +this.amp || 14;
    this.el.style.transform = `perspective(900px) rotateY(${x * a}deg) rotateX(${-y * a}deg) translateZ(8px)`;
  }
  @HostListener('mouseleave') l() { this.el.style.transform = ''; }
}
@Directive({ selector: '[magnet]' })
export class Magnet {
  private el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  @HostListener('mousemove', ['$event']) m(e: MouseEvent) { const r = this.el.getBoundingClientRect(); this.el.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.3}px,${(e.clientY - r.top - r.height / 2) * 0.4}px)`; }
  @HostListener('mouseleave') l() { this.el.style.transform = ''; }
}
/** Spotlight: a soft light follows the mouse inside the card. */
@Directive({ selector: '[spot]' })
export class Spot {
  private el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  @HostListener('mousemove', ['$event']) m(e: MouseEvent) { const r = this.el.getBoundingClientRect(); this.el.style.setProperty('--sx', e.clientX - r.left + 'px'); this.el.style.setProperty('--sy', e.clientY - r.top + 'px'); }
}
/** Scroll reveal. Variants: reveal="left|right|zoom|flip" (default: slide up). Delay: style="--d:.2s". */
@Directive({ selector: '[reveal]' })
export class Reveal implements OnInit {
  @Input('reveal') kind = '';
  private el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  ngOnInit() {
    this.el.classList.add('rv'); if (this.kind) this.el.classList.add('rv-' + this.kind);
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { this.el.classList.add('in'); io.disconnect(); setTimeout(() => this.el.classList.add('done'), 1300); } }, { threshold: 0.04, rootMargin: '0px 0px -8% 0px' });
    io.observe(this.el);
  }
}
/** Word-by-word slide-up title animation. */
@Directive({ selector: '[split]' })
export class Split {
  constructor() {
    const el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement; el.classList.add('sp');
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return; io.disconnect();
      const words = (el.textContent || '').trim().split(/\s+/); el.textContent = '';
      words.forEach((w, i) => { const o = document.createElement('span'), n = document.createElement('span'); o.className = 'w'; n.textContent = w; n.style.setProperty('--i', String(i)); o.appendChild(n); el.appendChild(o); el.appendChild(document.createTextNode(' ')); });
      requestAnimationFrame(() => el.classList.add('sp-on'));
    }, { threshold: 0.2 }); io.observe(el);
  }
}
@Directive({ selector: '[scramble]' })
export class Scramble {
  constructor() {
    const el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement, ch = '!<>-_/[]{}=+*^?#01';
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return; io.disconnect(); const fin = el.textContent || ''; let f = 0;
      const id = setInterval(() => { el.textContent = fin.split('').map((c, i) => c === ' ' || i < f / 2 ? c : ch[(Math.random() * ch.length) | 0]).join(''); if (++f > fin.length * 2) { el.textContent = fin; clearInterval(id); } }, 28);
    }); io.observe(el);
  }
}
@Directive({ selector: '[count]' })
export class Count {
  @Input('count') to = 0;
  constructor() {
    const el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return; io.disconnect(); const t0 = performance.now();
      const st = (t: number) => { const k = Math.min(1, (t - t0) / 1400); el.textContent = String(Math.round(this.to * (1 - Math.pow(1 - k, 3)))); if (k < 1) requestAnimationFrame(st); }; requestAnimationFrame(st);
    }); io.observe(el);
  }
}
/** The road: --p = how far the car has driven (0→1). Adds .drive while scrolling, lights checkpoints, updates the HUD label. */
@Directive({ selector: '[scrollFill]' })
export class ScrollFill {
  private el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private t = 0; private items: HTMLElement[] = []; private hud: HTMLElement | null = null;
  @HostListener('window:scroll') s() {
    const r = this.el.getBoundingClientRect(), p = Math.max(0, Math.min(1, (innerHeight * 0.65 - r.top) / r.height));
    this.el.style.setProperty('--p', String(p));
    this.el.classList.add('drive'); clearTimeout(this.t); this.t = window.setTimeout(() => this.el.classList.remove('drive'), 180);
    if (!this.items.length) { this.items = Array.from(this.el.querySelectorAll<HTMLElement>('.ti')); this.hud = this.el.querySelector('.hud b'); }
    let label = '';
    for (const it of this.items) { const on = p >= (it.offsetTop + 40) / this.el.offsetHeight; it.classList.toggle('on', on); if (on) label = it.dataset['label'] || label; }
    if (this.hud && this.hud.textContent !== (label || 'Départ')) this.hud.textContent = label || 'Départ';
  }
}
/** Mouse parallax variables (--mx / --my) for the hero. */
@Directive({ selector: '[parallax]' })
export class Parallax {
  private el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  @HostListener('mousemove', ['$event']) m(e: MouseEvent) { const r = this.el.getBoundingClientRect(); this.el.style.setProperty('--mx', String(((e.clientX - r.left) / r.width) * 2 - 1)); this.el.style.setProperty('--my', String(((e.clientY - r.top) / r.height) * 2 - 1)); }
  @HostListener('touchmove', ['$event']) t(e: TouchEvent) { const r = this.el.getBoundingClientRect(), p = e.touches[0]; this.el.style.setProperty('--mx', String(Math.max(-1, Math.min(1, ((p.clientX - r.left) / r.width) * 2 - 1)))); this.el.style.setProperty('--my', String(Math.max(-1, Math.min(1, ((p.clientY - r.top) / r.height) * 2 - 1)))); }
  @HostListener('touchend') te() { this.l(); }
  @HostListener('mouseleave') l() { this.el.style.setProperty('--mx', '0'); this.el.style.setProperty('--my', '0'); }
}
/** Scroll parallax: element drifts vertically at its own speed (--py). */
@Directive({ selector: '[py]' })
export class Py implements OnInit {
  @Input('py') f = 0.1;
  private el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  ngOnInit() { this.s(); }
  @HostListener('window:scroll') s() { const r = this.el.getBoundingClientRect(); this.el.style.setProperty('--py', (r.top + r.height / 2 - innerHeight / 2) * -this.f + 'px'); }
}

/** Floating in space: element lags/leads the scroll by its depth and tilts a little, plus a gentle drift (CSS). float="1.2" = depth, negative = tilts the other way. */
const FLOATS = new Set<Float>(); let floatBound = false;
@Directive({ selector: '[float]' })
export class Float implements OnInit, OnDestroy {
  @Input('float') z: number | string = 1;
  private el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  ngOnInit() {
    FLOATS.add(this); this.el.classList.add('fl');
    this.el.style.setProperty('--z', String(Math.abs(+this.z || 1))); this.el.style.setProperty('--t', (7 + Math.random() * 4).toFixed(1) + 's'); this.el.style.setProperty('--dly', '-' + (Math.random() * 6).toFixed(1) + 's');
    if (!floatBound) { floatBound = true; let q = false; const h = () => { if (q) return; q = true; requestAnimationFrame(() => { q = false; FLOATS.forEach(f => f.update()); }); }; addEventListener('scroll', h, { passive: true }); addEventListener('resize', h); }
    this.update();
  }
  ngOnDestroy() { FLOATS.delete(this); }
  update() {
    const r = this.el.getBoundingClientRect(), vh = innerHeight; if (r.bottom < -250 || r.top > vh + 250) return;
    const c = (r.top + r.height / 2 - vh / 2) / vh, z = +this.z || 1;
    this.el.style.setProperty('--fy', (-c * 38 * Math.abs(z)).toFixed(1)); this.el.style.setProperty('--rz', (c * 2.2 * Math.sign(z)).toFixed(2));
  }
}

@Component({
  selector: 'app-root', imports: [Bg3d, Cursor, Shots, SkillSphere, Tilt, Magnet, Spot, Reveal, Split, Scramble, Count, ScrollFill, Parallax, Py, Float],
  template: `
    <app-cursor/>
    <bg-3d/>
    <div class="prog" [style.width.%]="prog()"></div>
    <div class="loader" [class.done]="ready()">
      <div class="ld">
        <img class="ldimg"
             src="/projects/profile-1254.webp"
             srcset="/projects/profile-1254.webp 800w, /projects/profile-1254.webp 800w"
             sizes="min(340px, 80vw)"
             width="340" height="340"
             fetchpriority="high"
             alt="EML."/>
        <i><u [style.width.%]="pct()"></u></i><small>{{ pct() }}%</small>
      </div>
    </div>

    <header class="nav">
      <div class="pill">
        <a href="#top" class="logo" (click)="closeMenu()">
          <span class="av"><img src="/projects/avatar-512.webp" width="40" height="40" alt=""/></span>EML<span>.</span>
        </a>
        <nav>
          @for (l of links; track l.id) { <a [href]="'#' + l.id" [class.on]="active() === l.id">{{ l.t }}</a> }
          <a class="dl" href="/projects/El_Makhtar_Laarif_cv.pdf" download="El_Makhtar_Laarif_cv.pdf">CV ↓</a>
          <a href="#contact" class="cta" magnet>Contact</a>
        </nav>
        <button class="burger" [class.open]="menu()" (click)="toggleMenu()" [attr.aria-expanded]="menu()" aria-label="Menu"><i></i><i></i></button>
      </div>
      <div class="mnav" [class.open]="menu()" (click)="closeMenu()">
        @for (l of links; track l.id; let i = $index) { <a [href]="'#' + l.id" [class.on]="active() === l.id" [style.--i]="i">{{ l.t }}</a> }
        <a class="dl" [style.--i]="4" href="/projects/El_Makhtar_Laarif_cv.pdf" download="El_Makhtar_Laarif_cv.pdf">↓ Télécharger mon CV</a>
        <a href="#contact" class="cta" [style.--i]="5">Contact</a>
      </div>
    </header>

    <main id="top" [class.go]="ready()">
      <section class="hero" parallax>
        <div class="htxt"><p class="tag"><i></i> Disponible · stage & alternance</p>
          <h1 class="mega"><span class="ln"><span>El Makhtar</span></span><span class="ln"><span class="grad">Laarif</span></span></h1>
          <p class="role">&gt; {{ typed() }}<b class="caret"></b></p>
          <p class="sub">Je conçois des applications web performantes — de l’API Java à l’interface Angular.</p>
          <div class="btns">
            <a class="btn" href="#projects" magnet>Voir mes projets</a>
            <a class="btn cv" href="projects/El_Makhtar_Laarif_cv.pdf" download="El_Makhtar_Laarif_cv.pdf" magnet>↓ Télécharger mon CV</a>
            <a class="btn ghost" href="https://github.com/ELMAKHTARLAARIF" target="_blank" magnet>GitHub ↗</a>
          </div>
        </div>
        <div class="scene">
          <div class="photo">
            <img src="/projects/profile-800.webp"
                 srcset="/projects/profile-1254.webp 600w, /projects/profile-1254.webp 900w"
                 sizes="(max-width: 860px) 300px, 380px"
                 width="380" height="475"
                 fetchpriority="high"
                 alt="El Makhtar Laarif"/>
          </div>
        </div>
        <div class="scrollhint"><span>scroll</span><i></i></div>
      </section>

      <div class="marq">
        <div class="row">@for (k of [1, 2]; track k) { <span>{{ m1 }}</span> }</div>
        <div class="row rev">@for (k of [1, 2]; track k) { <span>{{ m2 }}</span> }</div>
      </div>

      <!-- 01 · ABOUT (floating in space) -->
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
              <div class="dots"><i></i><i></i><i></i><span>profile.ts</span></div>
              <pre [innerHTML]="code"></pre>
            </div>
          </div>
          <div class="b-stats">
            <div class="fc" style="--z:1.3;--t:6.5s;--dly:-1s;--r0:-1deg;--r1:1deg"><div class="glass st" spot tilt reveal="zoom"><b [count]="3">0</b>projets</div></div>
            <div class="fc" style="--z:.8;--t:7.5s;--dly:-3s;--r0:1deg;--r1:-1deg"><div class="glass st" spot tilt reveal="zoom" style="--d:.08s"><b [count]="24">0</b>repos GitHub</div></div>
            <div class="fc" style="--z:1.5;--t:6s;--dly:-2s;--r0:-.8deg;--r1:.8deg"><div class="glass st" spot tilt reveal="zoom" style="--d:.16s"><b [count]="10">0</b>technos</div></div>
            <div class="fc" style="--z:1;--t:8s;--dly:-4s;--r0:.8deg;--r1:-1deg"><div class="glass st" spot tilt reveal="zoom" style="--d:.24s"><b [count]="1">0</b>stage PFA</div></div>
          </div>
          <div class="fc b-loc" style="--z:1.4;--t:7s;--dly:-1.5s;--r0:.6deg;--r1:-.8deg">
            <div class="glass" spot reveal><span class="pin"><i></i></span><div><b>Youssoufia, Maroc 🇲🇦</b><small>Formation YouCode · UM6P</small></div></div>
          </div>
          <div class="fc b-lang" style="--z:.9;--t:9s;--dly:-5s;--r0:-.6deg;--r1:.6deg">
            <div class="glass" spot reveal style="--d:.1s"><b>Langues</b><div class="pills"><span>Amazigh</span><span>Arabe</span><span>Français A2</span><span>Anglais A2</span></div></div>
          </div>
          <div class="fc b-cv" style="--z:1.2;--t:7.5s;--dly:-2.5s;--r0:.7deg;--r1:-.7deg">
            <a class="glass" spot reveal style="--d:.2s" href="projects/El_Makhtar_Laarif_cv.pdf" download="El_Makhtar_Laarif_cv.pdf"><b>Télécharger mon CV</b><small>PDF · 1 page</small><span class="arr">↓</span></a>
          </div>
        </div>
      </section>

      <!-- 02 · SKILLS -->
      <section id="skills" class="sec">
        <div class="sech"><span class="eyebrow" scramble>02 / skills</span><h2><span split>Compétences</span></h2></div>
        <div class="skgrid">
          <div class="sphere" reveal="zoom" float="0.7"><skill-sphere/><p class="mut">Passe la souris (ou glisse le doigt) sur la sphère pour la faire tourner.</p></div>
          <div class="groups">
            @for (g of skills; track g.t; let i = $index) {
              <div class="glass sk" spot reveal [float]="i % 2 ? -1.1 : 1.1" [style.--d]="i * 0.07 + 's'"><h3><i>{{ g.i }}</i>{{ g.t }}</h3>
                <div class="pills">@for (s of g.l; track s) { <span>{{ s }}</span> }</div></div>
            }
          </div>
        </div>
      </section>

      <!-- 03 · PROJECTS -->
      <section id="projects" class="sec wide">
        <div class="sech"><span class="eyebrow" scramble>03 / work</span><h2><span split>Projets</span></h2></div>
        <article class="chap" reveal="flip">
          <div class="ch"><span class="num" [py]="0.12">01</span>
            <div><h3>Restaurant Management</h3><span class="badge">▣ Captures</span>
              <p>Application web pour un restaurant gastronomique, avec deux espaces bien séparés : un site client (accueil, carte, panier, réservation en ligne, suivi des commandes) et un tableau de bord administrateur (statistiques, commandes, réservations, gestion de la carte et des clients).</p>
              <div class="pills"><span>Laravel</span><span>PHP</span><span>Blade</span><span>Tailwind CSS</span><span>MySQL</span><span>Stripe</span></div>
              <a class="lnk" href="https://github.com/ELMAKHTARLAARIF/Gestion_restaurant" target="_blank" magnet>Voir le code ↗</a></div>
          </div>
          <h4 class="sub"><span>Espace client</span> site public</h4>
          <shots [list]="rsClient" float="0.6"/>
          <h4 class="sub admin"><span>Espace administrateur</span> dashboard sécurisé</h4>
          <shots [list]="rsAdmin" float="-0.6"/>
        </article>

        <article class="chap" reveal="flip">
          <div class="ch"><span class="num" [py]="0.12">02</span>
            <div><h3>Virtual Workspace</h3><span class="badge">▣ Captures</span>
              <p>Application web interactive de gestion du personnel : plan d’étage, affectation des collaborateurs aux salles selon leur rôle, profils avec expériences, validation des champs et sauvegarde dans le localStorage.</p>
              <div class="pills"><span>HTML</span><span>CSS</span><span>JavaScript ES6</span><span>localStorage</span></div>
              <a class="lnk" href="https://github.com/ELMAKHTARLAARIF/Virtual_Workspace" target="_blank" magnet>Voir le code ↗</a></div>
          </div>
          <shots [list]="ws" float="0.6"/>
        </article>

        <article class="chap" reveal="flip">
          <div class="ch"><span class="num" [py]="0.12">03</span>
            <div><h3>Clinic Manager</h3><span class="badge">▣ Captures</span>
              <p>Application Java EE de gestion de clinique avec trois espaces (admin, médecin, patient) : dashboard, médecins, patients, spécialités, départements, disponibilités et prise de rendez-vous.</p>
              <div class="pills"><span>Java</span><span>JSP · JSTL</span><span>Servlets</span><span>Hibernate</span><span>PostgreSQL</span><span>Maven</span></div>
              <a class="lnk" href="https://github.com/ELMAKHTARLAARIF/clinic-manager" target="_blank" magnet>Voir le code ↗</a></div>
          </div>
          <shots [list]="cl" float="-0.6"/>
        </article>
      </section>

      <!-- 04 · JOURNEY (a road, a car) -->
      <section id="journey" class="sec">
        <div class="sech"><span class="eyebrow" scramble>04 / journey</span><h2><span split>Parcours</span></h2></div>
        <div class="tl" scrollFill>
          <div class="road"><i class="dash"></i><i class="lit"></i></div>
          <span class="start">DÉPART</span>
          <div class="car" aria-hidden="true">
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
            <span class="hud"><b>Départ</b></span>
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
          <button class="btn" magnet (click)="copy()">{{ copied() ? 'Copié ✔' : 'mokhtarlaarif54@gmail.com' }}</button>
          <a class="btn cv" magnet href="projects/El_Makhtar_Laarif_cv.pdf" download="El_Makhtar_Laarif_cv.pdf">↓ Télécharger mon CV</a>
          <a class="btn ghost" magnet href="https://linkedin.com/in/laarif-el-makhtar" target="_blank">LinkedIn ↗</a>
          <a class="btn ghost" magnet href="tel:+212670983477">+212 670 983 477</a>
        </div>
        <footer><span>© 2026 El Makhtar Laarif · Youssoufia, Maroc · Fait avec Angular & Three.js</span><a href="#top" class="totop" magnet aria-label="Retour en haut">↑</a></footer>
      </section>
    </main>`,
})
export class App {
  zone = inject(NgZone);
  menu = signal(false);
  pct = signal(0); ready = signal(false); prog = signal(0); copied = signal(false); typed = signal(''); active = signal('');
  links = [{ id: 'about', t: 'À propos' }, { id: 'skills', t: 'Skills' }, { id: 'projects', t: 'Projets' }, { id: 'journey', t: 'Parcours' }];
  letters = 'Parlons-en'.split('');
  m1 = 'JAVA ✦ ANGULAR ✦ SPRING BOOT ✦ LARAVEL ✦ .NET ✦ POSTGRESQL ✦ DOCKER ✦ TAILWIND ✦ ';
  m2 = 'SPRING AI ✦ RAG ✦ LANGCHAIN ✦ MCP ✦ PGVECTOR ✦ AGENTS IA ✦ LLM ✦ GIT ✦ ';
  roles = ['Développeur Full Stack', 'Java · Spring Boot · Angular', 'Laravel · PHP · Tailwind', '.NET · SaaS', 'IA générative · RAG · MCP'];
  skills = [
    { i: '🎨', t: 'Front-End', l: ['HTML', 'CSS', 'Tailwind CSS', 'JavaScript', 'React JS', 'Angular'] },
    { i: '⚙️', t: 'Back-End', l: ['Java', 'JEE', 'Spring Boot', 'PHP', 'Laravel', '.NET'] },
    { i: '🤖', t: 'IA & IA générative', l: ['LLM', 'Prompt Engineering', 'Spring AI', 'LangChain', 'RAG', 'Agentic RAG', 'Embeddings', 'pgvector', 'Agents IA', 'MCP'] },
    { i: '🗄️', t: 'Bases de données', l: ['SQL Server', 'MySQL', 'PostgreSQL'] },
    { i: '🧰', t: 'Outils', l: ['Git', 'GitHub','Linux','Docker', 'Jira', 'Figma','CI','CD'] },
    { i: '🧭', t: 'Concepts & méthodes', l: ['POO', 'MVC', 'MVVM', 'Agile', 'Scrum'] }];
  code = `<i class="k">const</i> <i class="v">elMakhtar</i> = &#123;
  <i class="p">role</i>: <i class="s">'Full Stack Developer'</i>,
  <i class="p">school</i>: <i class="s">'YouCode · UM6P'</i>,
  <i class="p">stack</i>: [<i class="s">'Java'</i>, <i class="s">'Angular'</i>, <i class="s">'Laravel'</i>, <i class="s">'.NET'</i>],
  <i class="p">ai</i>: [<i class="s">'Spring AI'</i>, <i class="s">'RAG'</i>, <i class="s">'MCP'</i>],
  <i class="p">based</i>: <i class="s">'Youssoufia, Maroc 🇲🇦'</i>,
  <i class="p">learning</i>: <i class="s">'AI Agents'</i>,
  <i class="p">coffee</i>: <i class="k">Infinity</i>,
&#125;;`;
  rsClient = [{ src: 'projects/rs-c1.jpg', cap: 'Accueil' }, { src: 'projects/rs-c2.jpg', cap: 'La carte — filtres, recherche et panier' }, { src: 'projects/rs-c3.jpg', cap: 'Réservation de table en ligne' }, { src: 'projects/rs-c4.jpg', cap: 'Suivi des commandes en temps réel' }, { src: 'projects/rs-c5.jpg', cap: 'Connexion client' }];
  rsAdmin = [{ src: 'projects/rs-a1.jpg', cap: 'Tableau de bord & statistiques' }, { src: 'projects/rs-a2.jpg', cap: 'Gestion des commandes (pipeline)' }, { src: 'projects/rs-a3.jpg', cap: 'Gestion des réservations' }, { src: 'projects/rs-a4.jpg', cap: 'Ajout d’un plat à la carte' }, { src: 'projects/rs-a5.jpg', cap: 'Gestion des clients' }];
  ws = [{ src: 'projects/ws-1.jpg', cap: 'Plan d’étage & membres non affectés' }, { src: 'projects/ws-2.jpg', cap: 'Affectation à une salle selon le rôle' }, { src: 'projects/ws-3.jpg', cap: 'Détails du profil et expériences' }, { src: 'projects/ws-4.jpg', cap: 'Ajout d’un nouveau collaborateur' }];
  cl = [{ src: 'projects/cl-2.jpg', cap: 'Dashboard administrateur' }, { src: 'projects/cl-1.jpg', cap: 'Connexion' }, { src: 'projects/cl-3.jpg', cap: 'Gestion des médecins' }, { src: 'projects/cl-4.jpg', cap: 'Espace médecin' }];
  timeline = [
    { y: '2023', c: 'El Guerdane', d: '2023 – 2024 · El Guerdane', t: 'Lycée Al Irfane', s: 'Baccalauréat Sciences Physiques.' },
    { y: '2024', c: 'Agadir', d: '2024 – 2025 · Agadir', t: 'Faculté Ibn Zohr', s: '1ʳᵉ année en Électronique et Systèmes.' },
    { y: '2025', c: 'Youssoufia', d: '2025 – en cours · Youssoufia', t: 'YouCode — UM6P', s: 'Formation Développeur Full Stack.' },
    { y: '2026', c: 'Rabat', d: '05/2026 – 07/2026 · Rabat', t: 'Stage PFA — Ibn Maroc Holding', s: 'Développeur Full Stack .NET sur NIDAM, plateforme SaaS centralisée, sécurisée et évolutive pour la gestion des dossiers clients.' }];
  constructor() {
    const id = setInterval(() => { this.pct.update(p => Math.min(100, p + 4 + ((Math.random() * 6) | 0))); if (this.pct() >= 100) { clearInterval(id); setTimeout(() => this.ready.set(true), 250); } }, 60);
    this.zone.runOutsideAngular(() => addEventListener('scroll', () => {
      const p = (scrollY / Math.max(1, document.body.scrollHeight - innerHeight)) * 100;
      let a = ''; for (const l of this.links) { const el = document.getElementById(l.id); if (el && el.getBoundingClientRect().top < innerHeight * 0.45) a = l.id; }
      this.zone.run(() => { this.prog.set(p); if (a !== this.active()) this.active.set(a); });
    }, { passive: true }));
    this.zone.runOutsideAngular(() => {
      const root = document.documentElement; let q = false, px = 0, py = 0;
      const push = () => { q = false; root.style.setProperty('--mx', String(px)); root.style.setProperty('--my', String(py)); };
      const set = (x: number, y: number) => { px = +(x / innerWidth * 2 - 1).toFixed(3); py = +(y / innerHeight * 2 - 1).toFixed(3); if (!q) { q = true; requestAnimationFrame(push); } };
      addEventListener('mousemove', e => set(e.clientX, e.clientY)); addEventListener('touchmove', e => set(e.touches[0].clientX, e.touches[0].clientY), { passive: true });
    });
    let ri = 0, ci = 0, del = false;
    setInterval(() => { const w = this.roles[ri]; ci += del ? -1 : 1; this.typed.set(w.slice(0, ci)); if (!del && ci === w.length) { del = true; ci += 12; } else if (del && ci <= 0) { del = false; ri = (ri + 1) % this.roles.length; } }, 70);
  }
  toggleMenu() { this.menu.update(v => !v); document.body.classList.toggle('lock', this.menu()); }
  closeMenu() { if (this.menu()) { this.menu.set(false); document.body.classList.remove('lock'); } }
  @HostListener('window:keydown.escape') esc() { this.closeMenu(); }
  @HostListener('window:resize') rs() { if (innerWidth > 900) this.closeMenu(); }
  copy() { navigator.clipboard?.writeText('mokhtarlaarif54@gmail.com'); this.copied.set(true); setTimeout(() => this.copied.set(false), 1800); }
}