import { HttpClient } from '@angular/common/http';
import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  linkedSignal,
  signal,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { EMPTY } from 'rxjs';
import { environment } from '../../environments/environment';
import { ArtworkService } from '../core/artwork';
import { EventCategory } from '../core/models';

const PLAY_MS = 1500;

/**
 * Shows the organizer’s cover, a photo from ArtworkService, or a generated poster.
 * The poster plays once when the mouse enters, on tap and on keyboard focus. A parent marked
 * `data-plays-art` widens that area, for cards whose link covers the poster.
 */
@Component({
  selector: 'app-poster',
  template: `
    @if (photo(); as p) {
      <img
        [src]="p"
        alt=""
        width="960"
        height="720"
        decoding="async"
        (error)="photo.set(p === cover() ? artworkUrl() : null)"
      />
    } @else {
      <svg
        viewBox="0 0 400 300"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
        [class]="'tone-' + tone()"
        [class.play]="playing()"
      >
        <rect class="ground" width="400" height="300" />
        <g [attr.transform]="turn()">
          @switch (category()) {
            @case ('CONCERT') {
              @for (r of [250, 200, 150, 100, 50]; track r; let i = $index) {
                <circle
                  [class]="i % 2 ? 'ring ground' : 'ring figure'"
                  [style.--i]="4 - i"
                  [attr.cx]="cx()"
                  cy="300"
                  [attr.r]="r"
                />
              }
            }
            @case ('MATCH') {
              <path class="figure" d="M0 0h200v300H0z" />
              <circle class="ball accent" cx="200" cy="150" [attr.r]="60 + seed() * 6" />
              <path class="ground" d="M194 0h12v300h-12z" />
              <path class="ground" d="M0 90h60v120H0z" />
              <path class="figure" d="M340 90h60v120h-60z" />
            }
            @case ('THEATRE') {
              @for (x of [0, 1, 2, 3, 4, 5]; track x) {
                <path
                  [class]="x % 2 ? 'fold accent' : 'fold figure'"
                  [style.--away]="(x - 2.5) * 46 + 'px'"
                  [attr.d]="fold(x)"
                />
              }
            }
            @case ('FESTIVAL') {
              @for (x of [0, 1, 2, 3, 4]; track x) {
                <path
                  [class]="x % 2 ? 'flag accent' : 'flag figure'"
                  [style.--i]="x"
                  [attr.d]="flag(x, 0)"
                />
                <path
                  [class]="x % 2 ? 'flag figure' : 'flag accent'"
                  [style.--i]="x + 1"
                  [attr.d]="flag(x, 150)"
                />
              }
            }
            @default {
              <path class="figure" d="M60 70h280v55a25 25 0 0 0 0 50v55H60v-55a25 25 0 0 0 0-50z" />
              <path class="stub accent" [attr.d]="'M' + (180 + seed() * 14) + ' 70h26v160h-26z'" />
            }
          }
        </g>
      </svg>
    }
  `,
  styles: `
    :host {
      display: block;
      overflow: hidden;
      aspect-ratio: 4 / 3;
      border-radius: var(--radius-control);
    }
    svg,
    img {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    .tone-0 {
      --g: var(--blue-600);
      --f: var(--lemon-400);
      --a: var(--blue-300);
    }
    .tone-1 {
      --g: var(--lemon-400);
      --f: var(--blue-600);
      --a: var(--coral-600);
    }
    .tone-2 {
      --g: var(--night-700);
      --f: var(--blue-300);
      --a: var(--lemon-400);
    }
    .tone-3 {
      --g: var(--blue-300);
      --f: var(--night-900);
      --a: var(--white);
    }
    .ground {
      fill: var(--g);
    }
    .figure {
      fill: var(--f);
    }
    .accent {
      fill: var(--a);
    }
    .ring,
    .ball,
    .fold,
    .flag,
    .stub {
      transform-box: fill-box;
      transform-origin: center;
    }
    .flag {
      transform-origin: top;
    }
    .play .ring {
      animation: pulse 0.9s ease-in-out calc(var(--i) * 90ms);
    }
    .play .ball {
      animation: rally 1.4s ease-in-out;
    }
    .play .fold {
      animation: curtain 1.4s ease-in-out;
    }
    .play .flag {
      animation: wave 1s ease-in-out calc(var(--i) * 70ms);
    }
    .play .stub {
      animation: scan 1.4s ease-in-out;
    }
    @keyframes pulse {
      40% {
        transform: scale(1.18);
      }
      70% {
        transform: scale(0.96);
      }
    }
    @keyframes rally {
      25% {
        transform: translate(-105px, -34px);
      }
      50% {
        transform: translate(0, 26px);
      }
      75% {
        transform: translate(105px, -34px);
      }
    }
    @keyframes curtain {
      35%,
      60% {
        transform: translateX(var(--away));
      }
    }
    @keyframes wave {
      25% {
        transform: skewX(12deg) scaleY(0.92);
      }
      60% {
        transform: skewX(-10deg) scaleY(1.06);
      }
    }
    @keyframes scan {
      30% {
        transform: translateX(-110px);
      }
      75% {
        transform: translateX(6px);
      }
    }
  `,
})
export class Poster {
  readonly category = input.required<EventCategory>();
  readonly eventId = input.required<number>();
  /** Without a city there is no photo, only the generated poster. */
  readonly city = input<string>();

  readonly coverPhotoUrl = input<string | null>();
  readonly authenticatedCover = input(false);

  private readonly http = inject(HttpClient, { optional: true });
  private readonly artwork = inject(ArtworkService);
  private readonly coverUrl = computed(() => {
    const path = this.coverPhotoUrl();
    return path ? `${environment.gatewayUrl}${path}` : undefined;
  });
  private readonly privateCover = rxResource({
    params: () => (this.authenticatedCover() ? this.coverUrl() : undefined),
    stream: ({ params }) => this.http?.get(params, { responseType: 'blob' }) ?? EMPTY,
  });
  private readonly privateCoverObjectUrl = signal<string | null>(null);
  protected readonly cover = computed(() =>
    this.authenticatedCover() ? this.privateCoverObjectUrl() : this.coverUrl(),
  );
  protected readonly artworkUrl = computed(
    () => this.artwork.photoFor(this.category(), this.city())?.src ?? null,
  );
  protected readonly playing = signal(false);
  protected readonly photo = linkedSignal(() => this.cover() ?? this.artworkUrl());

  protected readonly tone = computed(() => this.eventId() % 4);
  protected readonly seed = computed(() => (this.eventId() * 7) % 10);
  protected readonly cx = computed(() => 80 + this.seed() * 27);
  /** Matches keep their pitch straight; other figures may be mirrored. */
  protected readonly turn = computed(() =>
    this.seed() % 2 && this.category() !== 'MATCH' ? 'matrix(-1 0 0 1 400 0)' : null,
  );

  constructor() {
    effect((onCleanup) => {
      const url = this.privateCover.hasValue()
        ? URL.createObjectURL(this.privateCover.value())
        : null;
      this.privateCoverObjectUrl.set(url);
      if (url) onCleanup(() => URL.revokeObjectURL(url));
    });

    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const listeners = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const play = () => {
      if (this.playing()) {
        return;
      }
      this.playing.set(true);
      timer = setTimeout(() => this.playing.set(false), PLAY_MS);
    };
    afterNextRender(() => {
      const area = host.closest('[data-plays-art]') ?? host;
      for (const type of ['pointerenter', 'pointerdown', 'focusin']) {
        area.addEventListener(type, play, { signal: listeners.signal, passive: true });
      }
    });
    inject(DestroyRef).onDestroy(() => {
      listeners.abort();
      clearTimeout(timer);
    });
  }

  protected fold(i: number): string {
    const x = i * 70;
    const sway = 20 + this.seed() * 5;
    return `M${x} 0h40q${sway} 150 0 300h-40q${sway} -150 0 -300z`;
  }

  protected flag(i: number, y: number): string {
    return `M${i * 80} ${y}h80l-${10 + this.seed() * 6} 120z`;
  }
}
