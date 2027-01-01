import { TestBed } from '@angular/core/testing';
import { PROPOSED_VENUE_CHOICES } from '../../core/config/venue-proposal';
import { ChoiceGroup } from './choice-group';

describe('ChoiceGroup', () => {
  it('shows a venue’s kinds as tiles under their map badge, ticking the picked one', async () => {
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

    const svgs = (radio: HTMLElement) => radio.querySelectorAll('svg').length;
    radios[1].click();
    await fixture.whenStable();
    expect(changed).toHaveBeenCalledWith('CLUB');
    expect(radios.map((radio) => radio.getAttribute('aria-checked'))).toEqual(['false', 'true', 'false', 'false']);
    expect(radios.map(svgs)).toEqual([1, 2, 1, 1]);
  });
});
