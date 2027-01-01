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

  it('shows each kind under its map pin, «Serata» under the one its place gives it', async () => {
    const { fixture, root, store } = await open();
    const tiles = () => [...root.querySelectorAll<HTMLElement>('app-choice-group [role=radio]')];
    const serataPin = () => tiles()[0].querySelector('.map-pin-wrap')?.className;
    expect(tiles().map((tile) => tile.textContent?.trim())).toEqual(['Serata', 'Congresso', 'Concerto']);
    expect(serataPin()).toContain('map-pin-wrap--club');
    expect(root.textContent).toContain('Il pin cambia con il locale che scegli in «Dove».');

    store.venue.set({ id: 'v1', name: 'Scuola Ritmo', address: 'Via Verdi 9', type: 'SCHOOL' });
    await fixture.whenStable();
    expect(serataPin()).toContain('map-pin-wrap--school');
    expect(root.textContent).toContain('Sulla mappa: Scuola, come il locale. È un congresso o un concerto? Sceglilo qui.');

    tiles()[1].click();
    await fixture.whenStable();
    expect(store.form.controls.eventType.value).toBe('CONGRESS');
    expect(root.querySelectorAll('app-moving-event-pin').length).toBe(1);
    expect(tiles()[1].querySelector('.map-pin-rays')).not.toBeNull();
    expect(root.textContent).toContain('Un congresso dura più giorni');

    tiles()[2].click();
    await fixture.whenStable();
    expect(root.textContent).toContain('Sulla mappa: Concerto, anche se il locale è una scuola.');
    store.form.controls.placeMode.setValue('address');
    await fixture.whenStable();
    expect(root.textContent).toContain('Sulla mappa: Concerto.');
  });

  it('asks a proposed night for its title last, its description apart; the others as they were', async () => {
    const { fixture, root, store } = await open();
    const fields = () => [...root.querySelectorAll('#editor-title, app-choice-group, app-style-picker, #editor-description')].map(
      (field) => field.id || field.tagName.toLowerCase(),
    );
    expect(fields()).toEqual(['app-choice-group', 'app-style-picker', 'editor-title']);
    expect(root.querySelector('h2')?.textContent).toContain('2');

    store.scope.set('organizer');
    await fixture.whenStable();
    expect(fields()).toEqual(['editor-title', 'app-choice-group', 'app-style-picker', 'editor-description']);
    expect(root.querySelector('h2')?.textContent).toContain('1');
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
