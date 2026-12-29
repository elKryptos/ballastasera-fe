import { Component, input } from '@angular/core';
import { GoingFaces } from '../../shared/going-faces/going-faces';

/** Who's going to a night, in Serate v2's rows, open night and panel: their faces (if any) and, written inside
 * it, how many. On a Ci vado just said (`plus`), a «+1» in the ✓'s colours (styles.css) pops up and rises away:
 * over the first face, the visitor's own, which it uncovers as it goes; with no faces, after the words. It
 * takes no room: nothing moves for it, and a long count stays whole. */
@Component({
  selector: 'app-who-goes',
  imports: [GoingFaces],
  host: { class: 'flex min-w-0 items-center' },
  // The words are cut short where the caller keeps them to one line (whitespace-nowrap), else they wrap.
  template: `
    @if (faces().length) {
    <span class="relative flex shrink-0">
      <app-going-faces beside [avatars]="faces()" [count]="count()" />
      @if (plus()) {
      <span class="plus-one on-face" aria-hidden="true">+1</span>
      }
    </span>
    }
    <span class="min-w-0 overflow-hidden text-ellipsis"><ng-content />@if (plus() && !faces().length) {<span class="plus-one" aria-hidden="true">+1</span>}</span>
  `,
  styles: `
    .plus-one {
      position: absolute;
      z-index: 1;
      margin-left: 0.375rem;
      padding: 0 0.3125rem;
      border-radius: 999px;
      background: var(--go-badge);
      color: var(--go-badge-ink);
      font-size: 0.75rem;
      font-weight: 800;
      line-height: 1.25rem;
      animation: plus-one 1.1s 0.1s ease-out both;
    }

    /* A face is 18px (GoingFaces, beside), the badge a little more. */
    .on-face {
      top: -0.0625rem;
      left: -0.1875rem;
      margin-left: 0;
    }

    @keyframes plus-one {
      0% {
        opacity: 0;
        transform: scale(0.4);
      }
      20% {
        opacity: 1;
        transform: scale(1.25);
      }
      35%,
      70% {
        opacity: 1;
        transform: none;
      }
      100% {
        opacity: 0;
        transform: translateY(-1.25rem);
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .plus-one {
        display: none;
      }
    }
  `,
})
export class WhoGoes {
  readonly faces = input<readonly string[]>([]);
  readonly count = input.required<number>();
  /** Ci vado just said here. */
  readonly plus = input(false);
}
