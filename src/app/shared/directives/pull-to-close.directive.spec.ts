import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PullToClose } from './pull-to-close.directive';

@Component({
  imports: [PullToClose],
  template: `
    <dialog [appPullToClose]="enabled()" open>
      <header data-pull-handle>
        <span class="title">Filtri</span>
        <button type="button" class="close">✕</button>
        <button type="button" class="grabber" data-pull-grabber></button>
      </header>
      <p class="body">…</p>
    </dialog>
  `,
})
class Host {
  readonly enabled = signal(true);
}

describe('PullToClose', () => {
  let fixture: ComponentFixture<Host>;
  let closed: number;

  const dialog = () => fixture.nativeElement.querySelector('dialog') as HTMLDialogElement;
  const at = (selector: string) => fixture.nativeElement.querySelector(selector) as HTMLElement;
  /** A pointer event, as jsdom has none: a MouseEvent with the pointer's fields. */
  const pointer = (target: EventTarget, type: string, clientY: number, pointerType = 'touch') => {
    const event = new MouseEvent(type, { clientY, bubbles: true });
    Object.defineProperties(event, { pointerId: { value: 1 }, pointerType: { value: pointerType } });
    target.dispatchEvent(event);
  };
  /** A finger from `from`, down `by` px, then lifted. */
  const pullFrom = (from: string, by: number, pointerType = 'touch') => {
    pointer(at(from), 'pointerdown', 100, pointerType);
    pointer(window, 'pointermove', 100 + by, pointerType);
    fixture.detectChanges();
    const translate = dialog().style.translate;
    pointer(window, 'pointerup', 100 + by, pointerType);
    fixture.detectChanges();
    return translate;
  };

  beforeEach(() => {
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    closed = 0;
    dialog().close = () => closed++;
  });

  it('follows a finger down the handle and closes past 80px', () => {
    expect(pullFrom('.title', 120)).toBe('0 120px');
    expect(closed).toBe(1);
  });

  it('springs back short of that', () => {
    expect(pullFrom('.title', 60)).toBe('0 60px');
    expect(closed).toBe(0);
    expect(dialog().style.translate).toBe('');
  });

  it('leaves the handle’s buttons their taps, but the grabber is part of it', () => {
    pullFrom('.close', 120);
    expect(closed).toBe(0);
    pullFrom('.grabber', 120);
    expect(closed).toBe(1);
  });

  it('takes no mouse, and nothing off the handle', () => {
    pullFrom('.title', 120, 'mouse');
    pullFrom('.body', 120);
    expect(closed).toBe(0);
  });

  it('does nothing while off (a sheet that is busy)', () => {
    fixture.componentInstance.enabled.set(false);
    fixture.detectChanges();
    pullFrom('.title', 120);
    expect(closed).toBe(0);
  });
});
