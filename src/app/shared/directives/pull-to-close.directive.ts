import { isPlatformBrowser } from '@angular/common';
import { DestroyRef, Directive, ElementRef, PLATFORM_ID, booleanAttribute, computed, inject, input, signal } from '@angular/core';

/** Pulled down further than this, the sheet closes when let go; less, it springs back. */
const CLOSE_PULL_PX = 80;
/** A pull shorter than this is a tap (the map's sheet uses the same idea, SWIPE_PX). */
const TAP_PX = 8;
/** A click this soon after a pull ends is that pull's own click, not a new tap. A finger that
 * moved often makes no click at all, so the pull must not wait for one. */
const PULL_CLICK_MS = 400;

/**
 * A sheet (an .ev-dialog <dialog>) pulled down by its handle closes, as a phone's sheets do: the element
 * marked [data-pull-handle] inside it (its header) takes a finger or a pen; the sheet follows it down and,
 * let go past CLOSE_PULL_PX, closes from there (dialog.close(): its (close) tells the component), short of
 * that it springs back. The handle's own buttons keep their taps, but for one marked [data-pull-grabber]
 * (the line at the top), part of the handle. A mouse has the ✕. Off with [appPullToClose]="false" (a sheet
 * that's busy). Its styles, the translate's transition and .pulling, are .ev-dialog's in styles.css.
 * «Chi ci va», the Filtri, every app-sheet.
 */
@Directive({
  selector: 'dialog[appPullToClose]',
  host: {
    '[class.pulling]': 'pulling()',
    '[style.translate]': 'offset()',
    '(pointerdown)': 'start($event)',
  },
})
export class PullToClose {
  readonly enabled = input(true, { alias: 'appPullToClose', transform: booleanAttribute });

  private readonly dialog: HTMLDialogElement = inject(ElementRef).nativeElement;
  /** Which finger is pulling, from where, how far down it is, and when the last real pull ended. */
  private pointer: number | null = null;
  private startY = 0;
  private lastPullEndedAt = 0;
  private readonly pull = signal(0);
  protected readonly pulling = signal(false);
  /** The CSS `translate` that follows the finger: apart from .ev-dialog's own `transform`, so the
   * closing slide still runs, from wherever the sheet was let go. */
  protected readonly offset = computed(() => (this.pull() > 0 ? `0 ${this.pull()}px` : null));

  /** The finger's moves, followed on the window (a finger pulling the sheet down soon leaves the handle),
   * and only during a pull: a closed sheet, or one just looked at, listens to nothing. */
  private readonly onMove = (event: PointerEvent) => this.move(event);
  private readonly onEnd = (event: PointerEvent) => this.end(event);
  private readonly onCancel = (event: PointerEvent) => this.cancel(event);

  constructor() {
    inject(DestroyRef).onDestroy(() => this.unlisten());
    if (!isPlatformBrowser(inject(PLATFORM_ID))) return;
    // Each opening starts in place: one closed by a pull kept its offset while it slid away, one closed
    // mid-pull (Esc) may have a pull still going.
    const observer = new MutationObserver(() => {
      if (this.dialog.open) this.reset();
    });
    observer.observe(this.dialog, { attributes: true, attributeFilter: ['open'] });
    inject(DestroyRef).onDestroy(() => observer.disconnect());
  }

  /** Whether the click being handled ends a pull rather than being a tap: released over the backdrop or
   * the grabber, it lands there too. */
  wasPull(): boolean {
    return performance.now() - this.lastPullEndedAt < PULL_CLICK_MS;
  }

  protected start(event: PointerEvent): void {
    if (!this.enabled() || event.pointerType === 'mouse' || this.pointer !== null) return;
    const target = event.target as Element;
    if (!target.closest('[data-pull-handle]')) return;
    const control = target.closest('button, a, input, select, textarea');
    if (control && !control.hasAttribute('data-pull-grabber')) return;
    this.pointer = event.pointerId;
    this.startY = event.clientY;
    this.pulling.set(true);
    window.addEventListener('pointermove', this.onMove);
    window.addEventListener('pointerup', this.onEnd);
    window.addEventListener('pointercancel', this.onCancel);
  }

  /** Only the finger that started the pull moves the sheet: a second one is ignored. */
  private move(event: PointerEvent): void {
    if (event.pointerId !== this.pointer) return;
    this.pull.set(Math.max(0, event.clientY - this.startY));
  }

  /** Let go: far enough, it closes (keeping its offset, so it slides away from there); otherwise it
   * springs back. */
  private end(event: PointerEvent): void {
    if (event.pointerId !== this.pointer) return;
    this.unlisten();
    this.pointer = null;
    this.pulling.set(false);
    const pulled = this.pull();
    if (pulled > TAP_PX) this.lastPullEndedAt = performance.now();
    if (pulled > CLOSE_PULL_PX) this.dialog.close();
    else this.pull.set(0);
  }

  private cancel(event: PointerEvent): void {
    if (event.pointerId !== this.pointer) return;
    this.reset();
  }

  private reset(): void {
    this.unlisten();
    this.pointer = null;
    this.pulling.set(false);
    this.pull.set(0);
  }

  private unlisten(): void {
    if (typeof window === 'undefined') return;
    window.removeEventListener('pointermove', this.onMove);
    window.removeEventListener('pointerup', this.onEnd);
    window.removeEventListener('pointercancel', this.onCancel);
  }
}
