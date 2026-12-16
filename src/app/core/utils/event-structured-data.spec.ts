import { EventCardDto, EventDetailDto } from '../models/event.model';
import { eventStructuredData, nightsStructuredData } from './event-structured-data';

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

  it('gives no end to a night that doesn\'t say when it ends, rather than a made-up one', () => {
    expect(eventStructuredData(night({ endAt: null }))).not.toHaveProperty('endDate');
  });
});

const row = (overrides: Partial<EventCardDto> = {}): EventCardDto =>
  ({
    id: 'e2',
    title: 'Capodanno Havana Night',
    flyerUrl: null,
    startAt: '2026-12-31T21:30:00Z',
    endAt: '2027-01-01T04:00:00Z',
    free: false,
    price: 40,
    currency: 'EUR',
    latitude: 45.69,
    longitude: 9.21,
    address: 'Via Cristoforo Colombo 1, 20841, Carate Brianza, Lombardy, Italy',
    organizerName: 'Polaris Studios',
    organizerInstagram: 'polarisstudios',
    venueName: 'Polaris Studios',
    danceStyles: ['Salsa'],
    status: 'PUBLISHED',
    ...overrides,
  }) as EventCardDto;

describe('nightsStructuredData', () => {
  it('lists the nights in order, each a dance event linking to its own page', () => {
    const data = nightsStructuredData({ name: 'Capodanno', path: '/capodanno-latino-milano' }, [row(), row({ id: 'e3' })], 'Milano');
    expect(data).toMatchObject({
      '@type': 'ItemList',
      url: 'https://ballastasera.it/capodanno-latino-milano',
      numberOfItems: 2,
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          item: {
            '@type': 'DanceEvent',
            url: 'https://ballastasera.it/evento/e2',
            location: { name: 'Polaris Studios', address: { addressLocality: 'Carate Brianza' } },
            organizer: { name: 'Polaris Studios', url: 'https://www.instagram.com/polarisstudios/' },
            offers: { price: 40 },
          },
        },
        { position: 2, item: { url: 'https://ballastasera.it/evento/e3' } },
      ],
    });
  });

  it('places a night without a venue or a town in the address in the city', () => {
    const data = nightsStructuredData({ name: 'Capodanno', path: '/x' }, [row({ venueName: null, address: 'Somewhere' })], 'Milano');
    const item = (data['itemListElement'] as { item: Record<string, unknown> }[])[0].item;
    expect(item['location']).toMatchObject({ name: 'Milano', address: { addressLocality: 'Milano' } });
  });
});
