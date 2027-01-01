import {
  Component,
  Directive,
  ElementRef,
  HostListener,
  Input,
  OnDestroy,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { Backdrop } from './hero3d';
import { Shots } from './widgets';



/** Scroll reveal with variants: reveal="left|right|zoom" (default: rise). */
@Directive({ selector: '[reveal]' })
export class Reveal implements OnInit, OnDestroy {
  @Input('reveal') kind = '';
  private el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private io?: IntersectionObserver;

  ngOnInit() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    this.el.classList.add('rv');
    if (this.kind) this.el.classList.add('rv-' + this.kind);
    this.io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        this.el.classList.add('in');
        this.io?.disconnect();
      },
      { threshold: 0.08, rootMargin: '0px 0px -6% 0px' },
    );
    this.io.observe(this.el);
  }

  ngOnDestroy() {
    this.io?.disconnect();
  }
}

/** Gentle 3D tilt — mouse/trackpad only, rAF-throttled, off for reduced motion. */
@Directive({ selector: '[tilt]' })
export class Tilt implements OnDestroy {
  private el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private raf = 0;
  private enabled =
    typeof matchMedia !== 'undefined' &&
    matchMedia('(pointer: fine)').matches &&
    !matchMedia('(prefers-reduced-motion: reduce)').matches;

  @HostListener('mousemove', ['$event'])
  onMove(event: MouseEvent) {
    if (!this.enabled || this.raf) return;
    const { clientX, clientY } = event;
    this.raf = requestAnimationFrame(() => {
      this.raf = 0;
      const rect = this.el.getBoundingClientRect();
      const x = (clientX - rect.left) / rect.width - 0.5;
      const y = (clientY - rect.top) / rect.height - 0.5;
      this.el.style.transform =
        'perspective(900px) rotateY(' + (x * 8).toFixed(2) + 'deg) rotateX(' + (-y * 8).toFixed(2) + 'deg)';
    });
  }

  @HostListener('mouseleave')
  onLeave() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.el.style.transform = '';
  }

  ngOnDestroy() {
    cancelAnimationFrame(this.raf);
  }
}

@Directive({ selector: '[count]' })
export class Count implements OnDestroy {
  @Input('count') to = 0;
  @Input() countSuffix = '';
  @Input() countPad = 0;
  private io?: IntersectionObserver;
  private raf = 0;

  constructor() {
    const el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    this.io = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      this.io?.disconnect();
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
        el.textContent = String(this.to).padStart(this.countPad, '0') + this.countSuffix;
        return;
      }
      const start = performance.now();
      const step = (now: number) => {
        const k = Math.min(1, (now - start) / 1400);
        const value = Math.round(this.to * (1 - Math.pow(1 - k, 3)));
        el.textContent = String(value).padStart(this.countPad, '0') + (k >= 1 ? this.countSuffix : '');
        if (k < 1) this.raf = requestAnimationFrame(step);
      };
      this.raf = requestAnimationFrame(step);
    }, { threshold: 0.4 });
    this.io.observe(el);
  }

  ngOnDestroy() {
    this.io?.disconnect();
    cancelAnimationFrame(this.raf);
  }
}

type ProjectFilter = 'all' | 'laravel' | 'spring' | 'java';

@Component({
  selector: 'app-root',
  imports: [Backdrop, Shots, Reveal, Tilt, Count],
  template: `
    <app-backdrop />
    <a class="skip-link" href="#work">Aller au contenu</a>
    <div class="scroll-progress" [style.width.%]="progress()" aria-hidden="true"></div>

    <!-- ───────── TOP BAR ───────── -->
    <header class="topbar">
      <a class="brand" href="#top" (click)="closeMenu()" aria-label="El Makhtar Laarif — accueil">
        <span class="brand-mark">E</span>
        <span class="brand-name">EL MAKHTAR <b>LAARIF</b></span>
      </a>

      <nav class="nav-links" aria-label="Navigation principale">
        @for (link of links; track link.id) {
          <a
            [href]="'#' + link.id"
            [class.on]="active() === link.id"
            [attr.aria-current]="active() === link.id ? 'true' : null">{{ link.label }}</a>
        }
      </nav>

      <div class="topbar-actions">
        <a class="nav-cta" href="/projects/El_Makhtar_Laarif_cv.pdf" download="El_Makhtar_Laarif_cv.pdf">
          CV <span aria-hidden="true">↓</span>
        </a>
        <button
          class="burger"
          [class.open]="menu()"
          (click)="toggleMenu()"
          [attr.aria-expanded]="menu()"
          aria-label="Menu">
          <i></i><i></i>
        </button>
      </div>
    </header>

    @if (menu()) {
      <nav class="mobile-nav" aria-label="Menu mobile">
        @for (link of links; track link.id; let i = $index) {
          <a [href]="'#' + link.id" (click)="closeMenu()">
            <small>0{{ i + 1 }}</small>{{ link.label }}
          </a>
        }
        <a class="mobile-cv" href="/projects/El_Makhtar_Laarif_cv.pdf" download="El_Makhtar_Laarif_cv.pdf">
          Télécharger mon CV ↓
        </a>
      </nav>
    }

    <main id="top" aria-label="Portfolio d’El Makhtar Laarif">
      <!-- ───────── HERO ───────── -->
      <section class="hero" aria-labelledby="hero-name">
        <p class="hero-kicker" aria-hidden="true">FULL STACK — JAVA · ANGULAR · LARAVEL · IA</p>

        <div class="hero-grid">
          <div class="hero-copy">
            <p class="eyebrow"><span class="status-dot"></span> Disponible · Projets &amp; opportunités</p>

            <h1 class="hero-title" id="hero-name">
              <span>EL MAKHTAR</span>
              <span class="outline">LAARIF</span>
            </h1>

            <p class="hero-role">Développeur Full Stack — Java, Spring Boot &amp; Angular<span class="red">.</span></p>
            <p class="hero-sub">
              Portfolio d’El Makhtar Laarif, développeur Full Stack au Maroc (YouCode · UM6P).
              Je conçois des applications web performantes — API REST Spring Boot, interfaces
              Angular, applications Laravel, jusqu’aux agents IA.
            </p>

            <div class="hero-actions">
              <a class="btn btn-red" href="#work">Voir mes projets <span aria-hidden="true">→</span></a>
              <a class="btn btn-ghost" href="https://github.com/ELMAKHTARLAARIF" target="_blank" rel="noopener">
                GitHub ↗
              </a>
            </div>

            <dl class="hero-meta">
              <div><dt>Basé à</dt><dd>Youssoufia, Maroc</dd></div>
              <div><dt>Formation</dt><dd>YouCode · UM6P</dd></div>
              <div><dt>Focus</dt><dd>Spring Boot · Angular · IA</dd></div>
            </dl>
          </div>

          <figure class="portrait-wrap" tilt>
            <span class="portrait-disc" aria-hidden="true"></span>
            <div class="portrait-frame">
              <img
                class="portrait"
                src="/projects/profile-black-red.webp"
                width="800"
                height="1067"
                fetchpriority="high" decoding="async"
                alt="Portrait d’El Makhtar Laarif" />
              <span class="portrait-shade" aria-hidden="true"></span>
              <figcaption class="portrait-tag">EML<span class="red">.</span> — 2026</figcaption>
            </div>
            <span class="portrait-ring" aria-hidden="true"></span>
            <span class="portrait-badge">FULL<br />STACK</span>
            <span class="float-chip chip-a">Spring Boot</span>
            <span class="float-chip chip-b">Angular</span>
            <span class="float-chip chip-c">REST API</span>
            <span class="vertical" aria-hidden="true">YOUSSOUFIA — MAROC</span>
          </figure>
        </div>

        <div class="hero-stats">
          @for (stat of stats; track stat.label) {
            <div class="stat">
              <strong [count]="stat.value" [countSuffix]="stat.suffix" [countPad]="stat.pad">0</strong>
              <span>{{ stat.label }}</span>
            </div>
          }
        </div>
      </section>

      <div class="marquee" aria-hidden="true">
        <div class="marquee-track"><span>{{ marquee }}</span><span>{{ marquee }}</span></div>
      </div>

      <!-- ───────── 01 · SELECTED WORK ───────── -->
      <section id="work" class="section">
        <div class="section-head" reveal>
          <p class="section-index">01 — Travaux sélectionnés</p>
          <h2 class="section-title">Projets<span class="red">.</span></h2>
          <p class="section-note">Trois applications complètes, du modèle de données à l’interface.</p>
        </div>

        <div class="filters" role="group" aria-label="Filtrer les projets par stack">
          <button type="button" [class.on]="filter() === 'all'" [attr.aria-pressed]="filter() === 'all'" (click)="filter.set('all')">Tous</button>
          <button type="button" [class.on]="filter() === 'laravel'" [attr.aria-pressed]="filter() === 'laravel'" (click)="filter.set('laravel')">Laravel</button>
          <button type="button" [class.on]="filter() === 'spring'" [attr.aria-pressed]="filter() === 'spring'" (click)="filter.set('spring')">Spring Boot</button>
          <button type="button" [class.on]="filter() === 'java'" [attr.aria-pressed]="filter() === 'java'" (click)="filter.set('java')">Java EE</button>
        </div>

        @if (show('laravel')) {
          <article class="project" reveal>
            <div class="project-head">
              <span class="project-num">01</span>
              <div class="project-main">
                <div class="project-top">
                  <h3>Restaurant Management</h3>
                  <span class="project-year">Laravel · 10 captures</span>
                </div>
                <p class="project-desc">
                  Application web pour un restaurant gastronomique, avec deux espaces bien séparés :
                  un site client (accueil, carte, panier, réservation en ligne, suivi des commandes)
                  et un tableau de bord administrateur (statistiques, commandes, réservations,
                  gestion de la carte et des clients).
                </p>
                <ul class="tags">
                  <li>Laravel</li><li>PHP</li><li>Blade</li><li>Tailwind CSS</li><li>MySQL</li><li>Stripe</li>
                </ul>
                <a class="project-link" href="https://github.com/ELMAKHTARLAARIF/Gestion_restaurant" target="_blank" rel="noopener">
                  Code du projet Restaurant Management sur GitHub <span aria-hidden="true">↗</span>
                </a>
              </div>
            </div>
            <p class="gallery-label">Espace client — site public</p>
            <shots [list]="rsClient" />
            <p class="gallery-label">Espace administrateur — dashboard sécurisé</p>
            <shots [list]="rsAdmin" />
          </article>
        }

        @if (show('spring')) {
          <article class="project project-featured" reveal>
            <div class="project-head">
              <span class="project-num">02</span>
              <div class="project-main">
                <div class="project-top">
                  <h3>Covoiturage</h3>
                  <span class="project-year">Spring Boot REST API · 5 écrans</span>
                </div>
                <p class="project-desc">
                  Plateforme de covoiturage multi-étapes : un conducteur publie un trajet avec ses
                  points d’arrêt (ville, heure de passage, prix depuis le départ), et un passager
                  réserve n’importe quel segment — par exemple Rabat → Tanger sur un trajet
                  Casablanca → Tanger — en payant seulement son tronçon. API REST complète en
                  Spring Boot, interface conçue en maquettes fidèles aux endpoints ci-dessous.
                </p>
                <ul class="tags">
                  <li>Java 17</li><li>Spring Boot 3.5</li><li>Spring Data JPA</li><li>PostgreSQL</li>
                  <li>MapStruct</li><li>Bean Validation</li><li>Swagger / OpenAPI</li><li>Docker Compose</li>
                </ul>
                <div class="project-features">
                  <div>
                    <h4>Recherche par segment</h4>
                    <p>Ville de départ, arrivée, date, places et prix max — résultats paginés avec prix du segment et places restantes.</p>
                  </div>
                  <div>
                    <h4>Réservation métier</h4>
                    <p>Montée avant descente, trajet PUBLIE uniquement, une réservation confirmée par passager, annulation jusqu’à 24 h avant.</p>
                  </div>
                  <div>
                    <h4>Cycle de vie</h4>
                    <p>PUBLIE → COMPLET quand il ne reste aucune place, puis TERMINE ou ANNULE par le conducteur propriétaire.</p>
                  </div>
                  <div>
                    <h4>Comptes &amp; véhicules</h4>
                    <p>Conducteurs (permis unique), passagers, véhicules (immatriculation unique, capacité 1 à 8), mots de passe BCrypt.</p>
                  </div>
                </div>
                <ul class="api-chips" aria-label="Endpoints principaux de l’API">
                  <li><b>GET</b> /api/trajet/search</li>
                  <li><b>POST</b> /api/conducteurs/{{ '{' }}id{{ '}' }}/trajets</li>
                  <li><b>POST</b> /api/passagers/{{ '{' }}id{{ '}' }}/reservations</li>
                  <li><b>PATCH</b> /api/…/trajets/{{ '{' }}id{{ '}' }}/terminer</li>
                </ul>
                <a class="project-link" href="https://github.com/ELMAKHTARLAARIF/covoiturage" target="_blank" rel="noopener">
                  Code du projet Covoiturage sur GitHub <span aria-hidden="true">↗</span>
                </a>
              </div>
            </div>
            <p class="gallery-label">Interface conçue pour l’API — écrans passager &amp; conducteur</p>
            <shots [list]="cov" />
          </article>
        }

        @if (show('java')) {
          <article class="project" reveal>
            <div class="project-head">
              <span class="project-num">03</span>
              <div class="project-main">
                <div class="project-top">
                  <h3>Clinic Manager</h3>
                  <span class="project-year">Java EE · 4 captures</span>
                </div>
                <p class="project-desc">
                  Application Java EE de gestion de clinique avec trois espaces (admin, médecin,
                  patient) : dashboard, médecins, patients, spécialités, départements, disponibilités
                  et prise de rendez-vous.
                </p>
                <ul class="tags">
                  <li>Java</li><li>JSP · JSTL</li><li>Servlets</li><li>Hibernate</li><li>PostgreSQL</li><li>Maven</li>
                </ul>
                <a class="project-link" href="https://github.com/ELMAKHTARLAARIF/clinic-manager" target="_blank" rel="noopener">
                  Code du projet Clinic Manager sur GitHub <span aria-hidden="true">↗</span>
                </a>
              </div>
            </div>
            <shots [list]="cl" />
          </article>
        }
      </section>

      <div class="route-divider" aria-hidden="true"><span class="route-dot"></span></div>

      <!-- ───────── 02 · PROFILE ───────── -->
      <section id="profile" class="section">
        <div class="section-head" reveal="left">
          <p class="section-index">02 — Profil</p>
          <h2 class="section-title">À propos<span class="red">.</span></h2>
        </div>

        <div class="profile-grid">
          <div class="profile-sticky" reveal>
            <p class="lead">
              Développeur Full Stack formé à <strong>YouCode (UM6P)</strong>, passionné par les
              technologies web et la création de solutions numériques performantes.
            </p>
            <p>
              Motivé, rigoureux et orienté résultats, je mets mes compétences au service de
              projets innovants — avec un intérêt croissant pour l’IA générative : RAG, agents
              et intégration LLM dans des applications réelles.
            </p>
            <a class="btn btn-ghost" href="/projects/El_Makhtar_Laarif_cv.pdf" download="El_Makhtar_Laarif_cv.pdf">
              Télécharger mon CV ↓
            </a>
          </div>

          <div reveal>
            <dl class="info-list">
              <div class="info-row"><dt>Localisation</dt><dd>Youssoufia, Maroc 🇲🇦</dd></div>
              <div class="info-row"><dt>Formation</dt><dd>YouCode · Université Mohammed VI Polytechnique</dd></div>
              <div class="info-row"><dt>Langues</dt><dd>Amazigh · Arabe · Français A2 · Anglais A2</dd></div>
              <div class="info-row"><dt>Actuellement</dt><dd>Agents IA · Spring AI · RAG · MCP</dd></div>
              <div class="info-row"><dt>Statut</dt><dd><span class="status-dot"></span> Disponible pour projets &amp; opportunités</dd></div>
            </dl>

            <div class="principles">
              @for (item of principles; track item.title; let i = $index) {
                <article class="principle" tilt>
                  <span>0{{ i + 1 }}</span>
                  <div>
                    <h3>{{ item.title }}</h3>
                    <p>{{ item.text }}</p>
                  </div>
                </article>
              }
            </div>
          </div>
        </div>
      </section>

      <div class="route-divider" aria-hidden="true"><span class="route-dot"></span></div>

      <!-- ───────── 03 · SERVICES ───────── -->
      <section id="services" class="section" aria-labelledby="services-title">
        <div class="section-head" reveal="zoom">
          <p class="section-index">03 — Services</p>
          <h2 class="section-title" id="services-title">Ce que je construis<span class="red">.</span></h2>
          <p class="section-note">Des applications complètes, pensées pour être utilisées — pas seulement démontrées.</p>
        </div>
        <div class="services-grid">
          @for (service of services; track service.title; let i = $index) {
            <article class="service-card" reveal tilt>
              <span class="service-num">0{{ i + 1 }}</span>
              <h3>{{ service.title }}</h3>
              <p>{{ service.text }}</p>
              <ul class="tags">
                @for (tag of service.tags; track tag) { <li>{{ tag }}</li> }
              </ul>
            </article>
          }
        </div>
      </section>

      <div class="route-divider" aria-hidden="true"><span class="route-dot"></span></div>

      <!-- ───────── 04 · EXPERTISE ───────── -->
      <section id="expertise" class="section">
        <div class="section-head" reveal="zoom">
          <p class="section-index">04 — Expertise</p>
          <h2 class="section-title">Compétences<span class="red">.</span></h2>
          <p class="section-note">Une stack complète, du front-end à l’IA générative.</p>
        </div>

        <div class="expertise-list" reveal>
          @for (group of skills; track group.title; let i = $index) {
            <div class="expertise-row">
              <p class="expertise-cat"><span>0{{ i + 1 }}</span>{{ group.title }}</p>
              <ul class="expertise-items">
                @for (skill of group.items; track skill) {
                  <li>{{ skill }}</li>
                }
              </ul>
            </div>
          }
        </div>
      </section>

      <div class="route-divider" aria-hidden="true"><span class="route-dot"></span></div>

      <!-- ───────── 05 · JOURNEY ───────── -->
      <section id="journey" class="section">
        <div class="section-head" reveal="left">
          <p class="section-index">05 — Parcours</p>
          <h2 class="section-title">Trajectoire<span class="red">.</span></h2>
        </div>

        <ol class="timeline">
          @for (step of timeline; track step.title) {
            <li class="timeline-item" reveal="left">
              <p class="timeline-date">{{ step.date }}<span>{{ step.place }}</span></p>
              <div class="timeline-body">
                <h3>{{ step.title }}</h3>
                <p>{{ step.text }}</p>
              </div>
            </li>
          }
        </ol>
      </section>

      <div class="route-divider" aria-hidden="true"><span class="route-dot"></span></div>

      <!-- ───────── 06 · FAQ + CONTACT ───────── -->
      <section id="faq" class="section" aria-labelledby="faq-title">
        <div class="section-head" reveal="left">
          <p class="section-index">06 — Questions fréquentes</p>
          <h2 class="section-title" id="faq-title">FAQ<span class="red">.</span></h2>
        </div>
        <div class="faq-list" reveal>
          @for (item of faq; track item.q) {
            <details class="faq-item">
              <summary>{{ item.q }}<span aria-hidden="true">+</span></summary>
              <p>{{ item.a }}</p>
            </details>
          }
        </div>
      </section>

      <section id="contact" class="section contact" aria-labelledby="contact-title">
        <span class="contact-bg" aria-hidden="true">CONTACT — CONTACT — CONTACT —</span>
        <p class="section-index" reveal>07 — Contact</p>
        <h2 class="contact-title" id="contact-title" reveal>
          Un projet<span class="red">?</span><br />
          <span class="outline">Parlons-en</span><span class="red">.</span>
        </h2>

        <div class="contact-actions" reveal>
          <button class="btn btn-red" type="button" (click)="copyEmail()">
            {{ copied() ? 'Email copié ✓' : 'mokhtarlaarif54@gmail.com' }}
          </button>
          <a class="btn btn-ghost" href="/projects/El_Makhtar_Laarif_cv.pdf" download="El_Makhtar_Laarif_cv.pdf">
            CV PDF ↓
          </a>
        </div>

        <div class="contact-grid" reveal>
          <a class="contact-card" href="https://github.com/ELMAKHTARLAARIF" target="_blank" rel="noopener">
            <small>GitHub</small><strong>ELMAKHTARLAARIF</strong><span aria-hidden="true">↗</span>
          </a>
          <a class="contact-card" href="https://linkedin.com/in/laarif-el-makhtar" target="_blank" rel="noopener">
            <small>LinkedIn</small><strong>laarif-el-makhtar</strong><span aria-hidden="true">↗</span>
          </a>
          <a class="contact-card" href="tel:+212670983477">
            <small>Téléphone</small><strong>+212 670 983 477</strong><span aria-hidden="true">↗</span>
          </a>
          <a class="contact-card" href="mailto:mokhtarlaarif54@gmail.com">
            <small>Email</small><strong>mokhtarlaarif54&#64;gmail.com</strong><span aria-hidden="true">↗</span>
          </a>
        </div>
      </section>
    </main>

    @if (progress() > 18) {
      <a class="back-top" href="#top" aria-label="Retour en haut de la page">↑</a>
    }

    <footer class="footer">
      <span>© 2026 El Makhtar Laarif — Youssoufia, Maroc</span>
      <span class="footer-stack">Angular · TypeScript</span>
      <a href="#top" aria-label="Retour en haut">Haut ↑</a>
    </footer>
  `,
})
export class App implements OnInit, OnDestroy {
  menu = signal(false);
  copied = signal(false);
  progress = signal(0);
  active = signal('');
  filter = signal<ProjectFilter>('all');

  links = [
    { id: 'work', label: 'Projets' },
    { id: 'profile', label: 'Profil' },
    { id: 'services', label: 'Services' },
    { id: 'expertise', label: 'Compétences' },
    { id: 'contact', label: 'Contact' },
  ];

  services = [
    {
      title: 'API REST Spring Boot',
      text: 'Back-ends Java propres et testés : règles métier, DTO, validation, sécurité, documentation Swagger et base PostgreSQL.',
      tags: ['Java 17', 'Spring Boot', 'JPA', 'PostgreSQL'],
    },
    {
      title: 'Interfaces Angular',
      text: 'Front-ends Angular rapides et responsive, du design system aux écrans métier connectés à vos API.',
      tags: ['Angular', 'TypeScript', 'Responsive', 'Accessibilité'],
    },
    {
      title: 'Applications Laravel',
      text: 'Sites et dashboards complets en PHP/Laravel : authentification, paiements, administration et espace client.',
      tags: ['Laravel', 'PHP', 'Blade', 'MySQL', 'Stripe'],
    },
    {
      title: 'IA appliquée',
      text: 'Intégration LLM dans des produits réels : RAG sur vos documents, agents et recherche sémantique avec pgvector.',
      tags: ['Spring AI', 'LangChain', 'RAG', 'MCP'],
    },
  ];

  faq = [
    {
      q: 'Qui est El Makhtar Laarif ?',
      a: 'Développeur Full Stack basé à Youssoufia, au Maroc, formé à YouCode (Université Mohammed VI Polytechnique). Je travaille avec Java / Spring Boot, Angular, Laravel et .NET, avec un focus croissant sur l’IA générative.',
    },
    {
      q: 'Quels projets puis-je voir dans ce portfolio ?',
      a: 'Trois applications complètes : Restaurant Management (Laravel, espace client et dashboard admin), Covoiturage (API REST Spring Boot de covoiturage multi-étapes avec réservation par segment) et Clinic Manager (Java EE). Le code de chaque projet est sur GitHub.',
    },
    {
      q: 'Es-tu disponible pour un stage ou un projet ?',
      a: 'Oui, je suis disponible pour des projets et des opportunités. Le plus simple : écris-moi à mokhtarlaarif54@gmail.com ou via LinkedIn, et télécharge mon CV depuis cette page.',
    },
    {
      q: 'Quelles technologies utilises-tu ?',
      a: 'Java, Spring Boot, Angular, TypeScript, PHP / Laravel, .NET, PostgreSQL, MySQL, Docker, Git — et côté IA : Spring AI, LangChain, RAG, pgvector et MCP.',
    },
  ];

  stats = [
    { value: 3, suffix: '', pad: 2, label: 'Projets présentés' },
    { value: 24, suffix: '+', pad: 0, label: 'Repos GitHub' },
    { value: 10, suffix: '+', pad: 0, label: 'Technologies' },
    { value: 1, suffix: '', pad: 2, label: 'Stage PFA' },
  ];

  marquee =
    'JAVA ✦ SPRING BOOT ✦ ANGULAR ✦ LARAVEL ✦ .NET ✦ POSTGRESQL ✦ DOCKER ✦ SPRING AI ✦ RAG ✦ MCP ✦ ';

  principles = [
    {
      title: 'Architecture propre',
      text: 'Des couches claires, un code lisible et des choix techniques justifiés.',
    },
    {
      title: 'Produit avant tout',
      text: 'Chaque fonctionnalité sert un usage réel, pas une démo.',
    },
    {
      title: 'IA appliquée',
      text: 'RAG, agents et LLM intégrés dans des applications utiles, pas des gadgets.',
    },
  ];

  skills = [
    { title: 'Front-End', items: ['HTML', 'CSS', 'Tailwind CSS', 'JavaScript', 'React JS', 'Angular'] },
    { title: 'Back-End', items: ['Java', 'JEE', 'Spring Boot', 'PHP', 'Laravel', '.NET'] },
    {
      title: 'IA & IA générative',
      items: ['LLM', 'Prompt Engineering', 'Spring AI', 'LangChain', 'RAG', 'Agentic RAG', 'Embeddings', 'pgvector', 'Agents IA', 'MCP'],
    },
    { title: 'Bases de données', items: ['SQL Server', 'MySQL', 'PostgreSQL'] },
    { title: 'Outils', items: ['Git', 'GitHub', 'Linux', 'Docker', 'Jira', 'Figma', 'CI', 'CD'] },
    { title: 'Concepts & méthodes', items: ['POO', 'MVC', 'MVVM', 'Agile', 'Scrum'] },
  ];

  timeline = [
    {
      date: '2023 – 2024',
      place: 'El Guerdane',
      title: 'Lycée Al Irfane',
      text: 'Baccalauréat Sciences Physiques.',
    },
    {
      date: '2024 – 2025',
      place: 'Agadir',
      title: 'Faculté Ibn Zohr',
      text: '1ʳᵉ année en Électronique et Systèmes.',
    },
    {
      date: '2025 – en cours',
      place: 'Youssoufia',
      title: 'YouCode — UM6P',
      text: 'Formation Développeur Full Stack.',
    },
    {
      date: '05/2026 – 07/2026',
      place: 'Rabat',
      title: 'Stage PFA — Ibn Maroc Holding',
      text: 'Développeur Full Stack .NET sur NIDAM, plateforme SaaS centralisée, sécurisée et évolutive pour la gestion des dossiers clients.',
    },
  ];

  rsClient = [
    { src: '/projects/rs-c1.webp', cap: 'Accueil' },
    { src: '/projects/rs-c2.webp', cap: 'La carte — filtres, recherche et panier' },
    { src: '/projects/rs-c3.webp', cap: 'Réservation de table en ligne' },
    { src: '/projects/rs-c4.webp', cap: 'Suivi des commandes en temps réel' },
    { src: '/projects/rs-c5.webp', cap: 'Connexion client' },
  ];

  rsAdmin = [
    { src: '/projects/rs-a1.webp', cap: 'Tableau de bord & statistiques' },
    { src: '/projects/rs-a2.webp', cap: 'Gestion des commandes (pipeline)' },
    { src: '/projects/rs-a3.webp', cap: 'Gestion des réservations' },
    { src: '/projects/rs-a4.webp', cap: 'Ajout d’un plat à la carte' },
    { src: '/projects/rs-a5.webp', cap: 'Gestion des clients' },
  ];

  cov = [
    { src: '/projects/cov-1.webp', cap: 'Recherche de trajets par segment — GET /api/trajet/search' },
    { src: '/projects/cov-2.webp', cap: 'Détail d’un trajet multi-étapes — GET /api/trajets/{id}' },
    { src: '/projects/cov-3.webp', cap: 'Réservation d’un segment — POST /api/passagers/{id}/reservations' },
    { src: '/projects/cov-4.webp', cap: 'Espace conducteur — publier, terminer, annuler un trajet' },
    { src: '/projects/cov-5.webp', cap: 'Conducteurs, passagers, véhicules & carte de l’API' },
  ];

  cl = [
    { src: '/projects/cl-2.webp', cap: 'Dashboard administrateur' },
    { src: '/projects/cl-1.webp', cap: 'Connexion' },
    { src: '/projects/cl-3.webp', cap: 'Gestion des médecins' },
    { src: '/projects/cl-4.webp', cap: 'Espace médecin' },
  ];

  show(kind: Exclude<ProjectFilter, 'all'>): boolean {
    return this.filter() === 'all' || this.filter() === kind;
  }

  toggleMenu() {
    this.menu.update((open) => !open);
    document.body.classList.toggle('lock', this.menu());
  }

  closeMenu() {
    this.menu.set(false);
    document.body.classList.remove('lock');
  }

  copyEmail() {
    navigator.clipboard?.writeText('mokhtarlaarif54@gmail.com');
    this.copied.set(true);
    setTimeout(() => this.copied.set(false), 1800);
  }

  private scrollRaf = 0;
  private sectionIo?: IntersectionObserver;
  private onScroll = () => {
    if (this.scrollRaf) return;
    this.scrollRaf = requestAnimationFrame(() => {
      this.scrollRaf = 0;
      const max = document.documentElement.scrollHeight - innerHeight;
      this.progress.set(max > 0 ? Math.min(100, (scrollY / max) * 100) : 0);
    });
  };

  ngOnInit() {
    addEventListener('scroll', this.onScroll, { passive: true });
    this.sectionIo = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) this.active.set(entry.target.id);
        }
      },
      { rootMargin: '-40% 0px -55% 0px' },
    );
    for (const link of this.links) {
      const el = document.getElementById(link.id);
      if (el) this.sectionIo.observe(el);
    }
  }

  ngOnDestroy() {
    removeEventListener('scroll', this.onScroll);
    cancelAnimationFrame(this.scrollRaf);
    this.sectionIo?.disconnect();
  }

  @HostListener('window:keydown.escape')
  onEscape() {
    this.closeMenu();
  }

  @HostListener('window:resize')
  onResize() {
    if (innerWidth > 900) this.closeMenu();
  }
}
