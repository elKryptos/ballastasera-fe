import { isPlatformBrowser } from '@angular/common';
import { Component, DestroyRef, ElementRef, PLATFORM_ID, effect, inject, input, model, signal, untracked, viewChild } from '@angular/core';
import { BackdropDismiss } from '../../core/utils/backdrop-dismiss';
import { PullToClose } from '../directives/pull-to-close.directive';

/** Light dismiss without closedby (Safari): only a click on the backdrop itself. */
const NATIVE_LIGHT_DISMISS = typeof HTMLDialogElement !== 'undefined' && 'closedBy' in HTMLDialogElement.prototype;

/** The pointers down on the page right now (fingers, a mouse button), by id. Watched from the moment this
 * file loads, in the browser: a sheet is often made just as it opens, too late to see the press it opens
 * under (a row held down). */
const pressedPointers = new Set<number>();
if (typeof window !== 'undefined') {
  window.addEventListener('pointerdown', (event) => pressedPointers.add(event.pointerId), true);
  const lift = (event: PointerEvent) => pressedPointers.delete(event.pointerId);
  window.addEventListener('pointerup', lift, true);
  window.addEventListener('pointercancel', lift, true);
}

let nextId = 0;

/**
 * A modal sheet with the app's .ev-dialog look (styles.css): from the bottom on phones, a card from
 * md up. Its title is its accessible name; ✕, Esc, a tap outside (closedby="any", with a fallback where
 * the browser lacks it) and a pull on its header (PullToClose) close it, but not while `busy` (a request
 * on its way). The content
 * is the body; [sheetFooter] stays pinned under it while the body scrolls. For the social features'
 * sheets: the profile's ⋯ menu, "Segnala", "Invita a ballare", the people blocked, a Serate row's
 * quick actions.
 * Opened under a finger still down (a row held down), its lift isn't a tap outside: the browser's light
 * dismiss would take it for one and close the sheet at once, so it waits for that lift.
 */
@Component({
  selector: 'app-sheet',
  imports: [PullToClose],
  templateUrl: './sheet.html',
  styleUrl: './sheet.css',
})
export class Sheet {
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  readonly open = model(false);
  readonly title = input.required<string>();
  /** A line under the title. */
  readonly subtitle = input<string | null>(null);
  readonly busy = input(false);

  protected readonly titleId = `sheet-title-${++nextId}`;
  /** The dialog's closedby: "none" only while the press it opened under is still down. */
  protected readonly closedBy = signal<'any' | 'none'>('any');
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly backdrop = new BackdropDismiss();
  /** Stops waiting for a lift (see waitForLift): one wait at a time. */
  private stopWaiting: (() => void) | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.stopWaiting?.());
    // showModal() puts it in the top layer, makes the page behind inert and traps the focus.
    effect(() => {
      if (!this.isBrowser) return;
      const dialog = this.dialog().nativeElement;
      if (this.open() && !dialog.open) {
        if (pressedPointers.size) untracked(() => this.waitForLift());
        dialog.showModal();
      } else if (!this.open() && dialog.open) dialog.close();
    });
  }

  protected close(): void {
    if (!this.busy()) this.open.set(false);
  }

  /** Esc and light dismiss arrive as a cancel: refused while busy. */
  protected onCancel(event: Event): void {
    if (this.busy()) event.preventDefault();
  }

  /** The fallback for light dismiss, where closedby isn't known: see BackdropDismiss. */
  protected pointerDown(event: PointerEvent): void {
    if (!NATIVE_LIGHT_DISMISS) this.backdrop.down(event, this.dialog().nativeElement);
  }

  protected pointerUp(event: PointerEvent): void {
    if (!NATIVE_LIGHT_DISMISS && this.backdrop.up(event, this.dialog().nativeElement)) this.close();
  }

  /** No light dismiss until every press down now is lifted, and that lift's own events are through. */
  private waitForLift(): void {
    this.stopWaiting?.();
    this.closedBy.set('none');
    let timer: ReturnType<typeof setTimeout> | undefined;
    const unlisten = () => {
      window.removeEventListener('pointerup', lifted, true);
      window.removeEventListener('pointercancel', lifted, true);
    };
    const lifted = () => {
      if (pressedPointers.size) return;
      unlisten();
      timer = setTimeout(() => this.closedBy.set('any'));
    };
    // After the module's own listeners (added first), so the lifted pointer is already gone from the set.
    window.addEventListener('pointerup', lifted, true);
    window.addEventListener('pointercancel', lifted, true);
    this.stopWaiting = () => {
      unlisten();
      clearTimeout(timer);
    };
  }
}
