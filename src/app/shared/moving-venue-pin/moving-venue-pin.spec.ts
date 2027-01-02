import { TestBed } from '@angular/core/testing';
import { VENUE_TYPES } from '../../core/config/map-pins';
import { MovingVenuePin } from './moving-venue-pin';

describe('MovingVenuePin', () => {
  const make = async (inputs: Record<string, unknown>) => {
    const fixture = TestBed.createComponent(MovingVenuePin);
    for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  };

  it.each(VENUE_TYPES)('draws a %s in layers that move, its sign under them with no glyph', async (type) => {
    const pin = await make({ type, size: 18 });
    expect(pin.dataset['kind']).toBe(type);
    expect(pin.style.width).toBe('18px');
    expect(pin.querySelectorAll('.part path').length).toBeGreaterThan(0);
    expect(pin.querySelector('app-venue-pin-icon path')).toBeNull();
    for (const part of pin.querySelectorAll<HTMLElement>('.part')) expect(part.style.transformOrigin).not.toContain('NaN');
  });

  it('takes turns with the others in a list, already mid-round', async () => {
    const turns = [await make({ type: 'BAR', calm: true }), await make({ type: 'BAR', calm: true })].map((pin) =>
      parseFloat(pin.style.getPropertyValue('--turn')),
    );
    expect(turns[0]).not.toBe(turns[1]);
    for (const turn of turns) expect(turn).toBeLessThan(0);
  });

  it('has no turn to wait for when it is the open one', async () => {
    expect((await make({ type: 'BAR' })).style.getPropertyValue('--turn')).toBe('');
  });
});
