import { Component, DestroyRef, ElementRef, afterNextRender, booleanAttribute, computed, inject, input, signal } from '@angular/core';
import { GOING_FACES } from '../../core/utils/going-faces';

/** A face's width and how much the next one covers of it: size-6 and -ml-2, or small, size-4.5 and -ml-1.5. */
const FACE_PX = { normal: 24, small: 18 } as const;
const OVERLAP_PX = { normal: 8, small: 6 } as const;

/** Who's going, on the map's card and the list's: the faces of the first few
 * (goingAvatars) and a "+N" for everyone else, count being the total — no
 * names, the event's page has those. Nobody going shows a face (they keep
 * their profile private, or have no photo), and it's the count in words, as
 * before there were faces. Each face is ringed in the card's colour, ring,
 * so the overlap reads as a stack.
 * It takes the rest of its row and shows as many faces as fit there: beside
 * the flyer a small phone leaves the list's row ~56px, three faces and a
 * "+N" are 72. Those that don't fit go into the "+N"; none fitting, it's the
 * count in words again, which truncates. */
@Component({
  selector: 'app-going-faces',
  template: `
    @if (faces().length) {
    <span class="flex shrink-0 items-center" role="img" [attr.aria-label]="count() + ' ' + words()">
      @for (url of faces(); track $index; let first = $first) {
      <img [src]="url" alt="" referrerpolicy="no-referrer" loading="lazy" decoding="async" draggable="false"
        class="rounded-full border-(--faces-ring) bg-(--ev-tag-bg) object-cover"
        [class]="small() ? 'size-4.5 border-[1.5px]' + (first ? '' : ' -ml-1.5') : 'size-6 border-2' + (first ? '' : ' -ml-2')" />
      }
      @if (more() > 0) {
      <span
        class="flex items-center justify-center rounded-full border-(--faces-ring) bg-(--ev-tag-bg) px-1 font-extrabold text-(--ev-tag-text) tabular-nums"
        [class]="small() ? '-ml-1.5 h-4.5 min-w-4.5 border-[1.5px] text-[0.625rem]' : '-ml-2 h-6 min-w-6 border-2 text-[0.6875rem]'">
        +{{ more() }}
      </span>
      }
    </span>
    } @else if (countInWords()) {
    <span class="min-w-0 truncate"><strong class="font-bold text-(--ev-text)">{{ count() }}</strong> {{ words() }}</span>
    }
  `,
  host: { class: 'flex min-w-0 flex-1', '[style.--faces-ring]': 'ring()' },
})
export class GoingFaces {
  readonly avatars = input<readonly string[] | undefined>([]);
  readonly count = input.required<number>();
  /** The card's background, as a colour. */
  readonly ring = input('var(--ev-surface)');
  /** With no face to show, the count in words ("3 ci vanno"). Off where the count is said already
   * (the list's ✓ button): then nothing. */
  readonly countInWords = input(true);
  /** Faces the height of a line of small text (18px), where 24px would make the row taller: the Serate tab's rows. */
  readonly small = input(false, { transform: booleanAttribute });
  /** The "+N" for everyone not shown. Off where the count is said already, by the side (the Serate tab's ✓). */
  readonly moreChip = input(true);

  /** The room this has, once measured: null server-side and until then,
   * which shows every face. */
  private readonly width = signal<number | null>(null);

  private readonly all = computed(() => (this.avatars() ?? []).slice(0, GOING_FACES));
  /** A number, so a resize that fits as many faces as before changes nothing. */
  private readonly shown = computed(() => {
    const width = this.width();
    let shown = this.all().length;
    if (width === null) return shown;
    const size = this.small() ? 'small' : 'normal';
    while (shown > 0 && stackWidth(shown, this.moreChip() ? this.count() - shown : 0, size) > width) shown--;
    return shown;
  });
  protected readonly faces = computed(() => this.all().slice(0, this.shown()));
  protected readonly more = computed(() => (this.moreChip() ? Math.max(0, this.count() - this.shown()) : 0));
  protected readonly words = computed(() => (this.count() === 1 ? 'ci va' : 'ci vanno'));

  constructor() {
    const host: HTMLElement = inject(ElementRef).nativeElement;
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => destroyRef.onDestroy(observeWidth(host, (width) => this.width.set(width))));
  }
}

/** How wide `faces` faces and, for `more` left out, their "+N" come out.
 * The chip is its border and padding (12px) plus ~7px a character. */
function stackWidth(faces: number, more: number, size: keyof typeof FACE_PX): number {
  const face = FACE_PX[size];
  const overlap = OVERLAP_PX[size];
  const chip = more > 0 ? Math.max(face, 12 + 7 * `+${more}`.length) - overlap : 0;
  return face + (face - overlap) * (faces - 1) + chip;
}

/** One ResizeObserver for every GoingFaces — the list has one per card. */
let observer: ResizeObserver | undefined;
const listeners = new WeakMap<Element, (width: number) => void>();

/** Calls listener with element's width as it changes; returns the call
 * that stops it. */
function observeWidth(element: Element, listener: (width: number) => void): () => void {
  observer ??= new ResizeObserver((entries) => {
    for (const entry of entries) listeners.get(entry.target)?.(entry.contentRect.width);
  });
  listeners.set(element, listener);
  observer.observe(element);
  return () => {
    observer?.unobserve(element);
    listeners.delete(element);
  };
}
