import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { DanceStylesService } from '../../../../core/services/dance-styles.service';
import { VenuesService } from '../../../../core/services/venues.service';
import { EventEditorFormStore } from '../event-editor-form.store';
import { BasicsSection } from './basics-section';

const STYLES = [
  { id: 1, name: 'Salsa', slug: 'salsa' },
  { id: 2, name: 'Bachata', slug: 'bachata' },
];

describe('BasicsSection', () => {
  const open = async () => {
    TestBed.configureTestingModule({
      providers: [
        EventEditorFormStore,
        { provide: VenuesService, useValue: {} },
        { provide: DanceStylesService, useValue: { getDanceStyles: () => of(STYLES) } },
      ],
    });
    const store = TestBed.inject(EventEditorFormStore);
    store.scope.set('submitter');
    const fixture = TestBed.createComponent(BasicsSection);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    return {
      fixture,
      root,
      store,
      salsa: root.querySelector<HTMLButtonElement>('app-style-picker button')!,
      alerts: () => [...root.querySelectorAll('[role=alert]')].map((one) => one.textContent?.trim()),
    };
  };

  it('says to pick all the styles in a tip with its bulb, not beside the label', async () => {
    const { root } = await open();
    expect(root.querySelector('#editor-styles')?.textContent?.trim()).toBe('Stili *');
    const tip = root.querySelector('app-style-picker + app-form-tip');
    expect(tip?.textContent?.trim()).toBe('Scegli tutti quelli che si ballano.');
    expect(tip?.querySelector('svg')).not.toBeNull();
  });

  it('asks for a style when the form is sent without one, until it has it', async () => {
    const { fixture, store, alerts } = await open();
    expect(alerts()).toEqual([]);
    // The others already touched: only the styles' own touch is left to show it.
    store.form.controls.title.markAsTouched();
    store.form.controls.eventType.markAsTouched();
    await fixture.whenStable();
    store.form.markAllAsTouched();
    await fixture.whenStable();
    expect(alerts()).toContain('Scegli almeno uno stile.');
    store.form.controls.danceStyleIds.setValue([1]);
    await fixture.whenStable();
    expect(alerts()).not.toContain('Scegli almeno uno stile.');
  });

  it('asks for a style again once the only one is dropped', async () => {
    const { fixture, store, salsa, alerts } = await open();
    salsa.click();
    await fixture.whenStable();
    expect(store.form.controls.danceStyleIds.value).toEqual([1]);
    expect(store.form.controls.danceStyleIds.dirty).toBe(true);
    expect(alerts()).toEqual([]);
    salsa.click();
    await fixture.whenStable();
    expect(alerts()).toEqual(['Scegli almeno uno stile.']);
  });
});
