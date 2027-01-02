import { TestBed } from '@angular/core/testing';
import { PROPOSED_VENUE_CHOICES } from '../../core/config/venue-proposal';
import { ChoiceGroup } from './choice-group';

describe('ChoiceGroup', () => {
  it('shows a venue’s kinds as tiles under their map badge, the picked one ticked and moving', async () => {
    const fixture = TestBed.createComponent(ChoiceGroup<string>);
    const changed = vi.fn();
    fixture.componentInstance.registerOnChange(changed);
    fixture.componentRef.setInput('choices', PROPOSED_VENUE_CHOICES);
    fixture.componentRef.setInput('label', "Che cos'è");
    fixture.componentRef.setInput('appearance', 'tiles');
    await fixture.whenStable();
    const radios = [...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('[role=radio]')];
    expect(radios.map((radio) => radio.textContent?.trim())).toEqual(['Scuola', 'Discoteca', 'Bar', 'Ristorante']);
    expect(radios.every((radio) => radio.querySelector('app-venue-pin-icon'))).toBe(true);

    const moves = (radio: HTMLElement) => radio.querySelector('app-moving-venue-pin') !== null;
    const ticked = (radio: HTMLElement) => radio.querySelector('svg path[d^="M5 12.5"]') !== null;
    expect(radios.some(moves)).toBe(false);
    radios[1].click();
    await fixture.whenStable();
    expect(changed).toHaveBeenCalledWith('CLUB');
    expect(radios.map((radio) => radio.getAttribute('aria-checked'))).toEqual(['false', 'true', 'false', 'false']);
    expect(radios.map(moves)).toEqual([false, true, false, false]);
    expect(radios.map(ticked)).toEqual([false, true, false, false]);

    radios[0].click();
    await fixture.whenStable();
    expect(radios.map(moves)).toEqual([true, false, false, false]);
  });
});
