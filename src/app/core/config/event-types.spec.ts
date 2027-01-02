import { EventType } from '../models/event.model';
import { venueTypeOfNight } from './event-types';

describe('venueTypeOfNight', () => {
  it.each<[EventType, string]>([
    ['SCHOOL', 'SCHOOL'],
    ['CLUB', 'CLUB'],
    ['BAR', 'BAR'],
    ['RESTAURANT', 'RESTAURANT'],
    ['EVENT', 'OTHER'],
  ])('reads the venue of a %s night', (eventType, venue) => {
    expect(venueTypeOfNight({ eventType, venueName: 'Ahynama' })).toBe(venue);
  });

  it.each<EventType>(['CONGRESS', 'CONCERT'])('says nothing of the place for a %s', (eventType) => {
    expect(venueTypeOfNight({ eventType, venueName: 'Ahynama' })).toBeNull();
  });

  it('has none without a venue', () => {
    expect(venueTypeOfNight({ eventType: 'EVENT', venueName: null })).toBeNull();
  });
});
