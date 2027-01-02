import type { DivIcon, DivIconOptions } from 'leaflet';
import { VENUE_PIN_COLORS, VENUE_TYPES } from '../../core/config/map-pins';
import { MapPinIcons } from './map-pin-icons';

describe('MapPinIcons.venue', () => {
  const icons = new MapPinIcons({ divIcon: (options: DivIconOptions) => ({ options }) } as unknown as typeof import('leaflet'));
  const draw = (icon: DivIcon) => {
    const element = document.createElement('div');
    element.innerHTML = icon.options.html as string;
    return element;
  };

  it.each(VENUE_TYPES)('rests a %s in one still drawing', (type) => {
    const badge = draw(icons.venue(type, false));
    expect(badge.querySelectorAll('svg').length).toBe(1);
    expect(badge.querySelector('.map-pin-wrap')).toBeNull();
  });

  it.each(VENUE_TYPES)('lights a %s up once tapped, its glyph in layers that move', (type) => {
    const badge = draw(icons.venue(type, true));
    expect(badge.querySelector(`.map-pin-wrap--selected.map-pin-wrap--${type.toLowerCase()} .map-pin-fx`)).not.toBeNull();
    expect(badge.querySelectorAll('.map-pin-glyph').length).toBeGreaterThan(0);
    expect(badge.querySelector('.map-pin-light > svg circle')?.getAttribute('fill')).toBe(VENUE_PIN_COLORS[type]);
  });

  it('gives back the very same icon while nothing changes, so the marker is left alone', () => {
    expect(icons.venue('BAR', true)).toBe(icons.venue('BAR', true));
    expect(icons.venue('BAR', true)).not.toBe(icons.venue('BAR', false));
  });
});
