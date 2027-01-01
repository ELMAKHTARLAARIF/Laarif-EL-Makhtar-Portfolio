import { Component, ElementRef, HostListener, OnDestroy, inject, input, signal } from '@angular/core';


export interface Shot {
  src: string;
  cap: string;
}

@Component({
  selector: 'shots',
  template: `
    <div class="shots" (mouseenter)="paused.set(true)" (mouseleave)="paused.set(false)" (focusin)="paused.set(true)" (focusout)="paused.set(false)">
      <div class="shots-bar">
        <span class="shots-caption">{{ current().cap }}</span>
        <span class="shots-count">{{ pad(index() + 1) }} / {{ pad(list().length) }}</span>
      </div>

      <div
        class="shots-viewport"
        (touchstart)="onTouchStart($event)"
        (touchend)="onTouchEnd($event)">
        @if (!paused() && !zoom() && list().length > 1) {
          @for (k of [index()]; track k) {
            <span class="shots-progress"></span>
          }
        }
        <button
          type="button"
          class="shots-open"
          (click)="open()"
          [attr.aria-label]="'Agrandir : ' + current().cap">
          @for (k of [index()]; track k) {
            <img class="shot-img" [src]="current().src" [alt]="current().cap" width="1000" height="586" loading="lazy" decoding="async" />
          }
        </button>
        @if (list().length > 1) {
          <img class="shot-preload" [src]="next().src" alt="" aria-hidden="true" width="1000" height="586" loading="lazy" decoding="async" />
        }

        @if (list().length > 1) {
          <button type="button" class="shots-btn prev" (click)="go(-1)" aria-label="Capture précédente">←</button>
          <button type="button" class="shots-btn next" (click)="go(1)" aria-label="Capture suivante">→</button>
        }
      </div>

      @if (list().length > 1) {
        <div class="shots-thumbs" role="group" aria-label="Choisir une capture">
          @for (shot of list(); track shot.src; let i = $index) {
            <button
              type="button"
              class="thumb"
              [class.on]="i === index()"
              (click)="index.set(i)"
              [attr.aria-label]="'Capture ' + (i + 1) + ' : ' + shot.cap"
              [attr.aria-current]="i === index() ? 'true' : null">{{ pad(i + 1) }}</button>
          }
        </div>
      }
    </div>

    @if (zoom()) {
      <div
        class="lightbox"
        role="dialog"
        aria-modal="true"
        [attr.aria-label]="current().cap"
        (click)="close()"
        (touchstart)="onTouchStart($event)"
        (touchend)="onTouchEnd($event)">
        <div class="lightbox-top" (click)="$event.stopPropagation()">
          <span>{{ pad(index() + 1) }} / {{ pad(list().length) }} — {{ current().cap }}</span>
          <button type="button" class="lightbox-close" (click)="close()" aria-label="Fermer">✕</button>
        </div>

        @if (list().length > 1) {
          <button
            type="button"
            class="lightbox-nav prev"
            (click)="go(-1); $event.stopPropagation()"
            aria-label="Capture précédente">←</button>
          <button
            type="button"
            class="lightbox-nav next"
            (click)="go(1); $event.stopPropagation()"
            aria-label="Capture suivante">→</button>
        }

        <img
          class="lightbox-img"
          [src]="current().src"
          [alt]="current().cap"
          width="1000" height="586" decoding="async"
          (click)="$event.stopPropagation()" />
        <p class="lightbox-hint">← → Naviguer · Échap Fermer</p>
      </div>
    }
  `,
})
export class Shots implements OnDestroy {
  list = input.required<Shot[]>();
  index = signal(0);
  zoom = signal(false);
  paused = signal(false);

  private touchX = 0;
  private timer?: ReturnType<typeof setInterval>;
  private io?: IntersectionObserver;
  private visible = signal(false);
  private host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  constructor() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    this.io = new IntersectionObserver(
      ([entry]) => {
        this.visible.set(entry.isIntersecting);
        if (entry.isIntersecting) this.start();
        else this.stop();
      },
      { threshold: 0.15 },
    );
    this.io.observe(this.host);
  }

  private start() {
    if (this.timer) return;
    this.timer = setInterval(() => {
      if (this.visible() && !this.paused() && !this.zoom() && this.list().length > 1) this.go(1);
    }, 4600);
  }

  private stop() {
    clearInterval(this.timer);
    this.timer = undefined;
  }

  next(): Shot {
    return this.list()[(this.index() + 1) % this.list().length];
  }

  current(): Shot {
    return this.list()[this.index()];
  }

  pad(n: number): string {
    return String(n).padStart(2, '0');
  }

  go(direction: number) {
    const total = this.list().length;
    this.index.update((i) => (i + direction + total) % total);
  }

  open() {
    this.zoom.set(true);
    document.body.classList.add('lock');
  }

  close() {
    this.zoom.set(false);
    document.body.classList.remove('lock');
  }

  onTouchStart(event: TouchEvent) {
    this.touchX = event.changedTouches[0].clientX;
  }

  onTouchEnd(event: TouchEvent) {
    const dx = event.changedTouches[0].clientX - this.touchX;
    if (Math.abs(dx) > 45) this.go(dx < 0 ? 1 : -1);
  }

  @HostListener('document:keydown', ['$event'])
  onKey(event: KeyboardEvent) {
    if (!this.zoom()) return;
    if (event.key === 'Escape') this.close();
    if (event.key === 'ArrowRight') this.go(1);
    if (event.key === 'ArrowLeft') this.go(-1);
  }

  ngOnDestroy() {
    this.stop();
    this.io?.disconnect();
    document.body.classList.remove('lock');
  }
}
