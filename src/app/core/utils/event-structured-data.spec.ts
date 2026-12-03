import { EventDetailDto } from '../models/event.model';
import { eventStructuredData } from './event-structured-data';

const night = (overrides: Partial<EventDetailDto> = {}): EventDetailDto =>
  ({
    id: 'e1',
    seriesId: null,
    slug: 'salsa-bachata-kizomba',
    title: 'Salsa Bachata Kizomba',
    eventType: 'CLUB',
    description: 'Una serata indimenticabile',
    flyerUrl: 'https://api.ballastasera.it/flyers/e1',
    flyerStatus: 'READY',
    startAt: '2026-12-04T21:00:00Z',
    endAt: '2026-12-05T02:00:00Z',
    liveNow: false,
    free: false,
    price: 15,
    currency: 'EUR',
    address: 'Via Achille Grandi 35, 20096, Pioltello, Lombardy, Italy',
    latitude: 45.498939,
    longitude: 9.31854,
    cityName: 'Milano',
    instagramUrl: null,
    whatsappUrl: null,
    organizer: { name: 'Time Club', website: 'https://mctimeclub.it/', instagram: 'timeclubpioltello' },
    venue: { id: 'v1', name: 'Time Club' },
    danceStyles: ['Bachata', 'Salsa'],
    likesCount: 0,
    goingCount: 0,
    status: 'PUBLISHED',
    ...overrides,
  }) as EventDetailDto;

describe('eventStructuredData', () => {
  it('describes the night as a dance event in its own town, at its venue', () => {
    const data = eventStructuredData(night());
    expect(data).toMatchObject({
      '@type': 'DanceEvent',
      url: 'https://ballastasera.it/evento/e1',
      name: 'Salsa Bachata Kizomba',
      startDate: '2026-12-04T21:00:00Z',
      eventStatus: 'https://schema.org/EventScheduled',
      image: ['https://api.ballastasera.it/flyers/e1'],
      location: {
        name: 'Time Club',
        url: 'https://ballastasera.it/luogo/v1',
        address: { addressLocality: 'Pioltello', postalCode: '20096', addressCountry: 'IT' },
        geo: { latitude: 45.498939, longitude: 9.31854 },
      },
      organizer: { name: 'Time Club', url: 'https://mctimeclub.it/' },
      offers: { price: 15, priceCurrency: 'EUR' },
    });
  });

  it('says a cancelled night is cancelled', () => {
    expect(eventStructuredData(night({ status: 'CANCELLED' }))['eventStatus']).toBe('https://schema.org/EventCancelled');
  });

  it('gives a free night a price of 0, and an unknown price none at all', () => {
    expect(eventStructuredData(night({ free: true, price: null }))['offers']).toMatchObject({ price: 0 });
    expect(eventStructuredData(night({ price: null }))['offers']).toBeUndefined();
  });

  it('leaves out what the night lacks: flyer, venue, organizer', () => {
    const data = eventStructuredData(night({ flyerUrl: null, venue: null, organizer: null }));
    expect(data['image']).toBeUndefined();
    expect(data['organizer']).toBeUndefined();
    expect(data['location']).toMatchObject({ name: 'Pioltello' });
  });
});
