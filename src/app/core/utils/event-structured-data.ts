import { EventDetailDto } from '../models/event.model';
import { ORIGIN, clip } from '../services/seo.service';
import { addressPrimary, addressTown, instagramUrl } from './event-format';

/** What a night's page tells Google about it as data (schema.org/DanceEvent, an Event): the name,
 * when, where, the flyer, who puts it on and the price. It's what puts a night in Google's own list
 * of events for a search like "serate bachata Milano", with its date beside it. */
export function eventStructuredData(event: EventDetailDto): Record<string, unknown> {
  const url = `${ORIGIN}/evento/${event.id}`;
  const town = addressTown(event.address) ?? event.cityName;
  const postalCode = event.address.match(/\b\d{5}\b/)?.[0];
  const organizer = event.organizer;
  const organizerUrl = organizer?.website || (organizer?.instagram ? instagramUrl(organizer.instagram) : null);

  return {
    '@context': 'https://schema.org',
    '@type': 'DanceEvent',
    '@id': `${url}#event`,
    url,
    name: event.title,
    ...(event.description && { description: clip(event.description, 500) }),
    startDate: event.startAt,
    endDate: event.endAt,
    eventStatus: `https://schema.org/${event.status === 'CANCELLED' ? 'EventCancelled' : 'EventScheduled'}`,
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    inLanguage: 'it-IT',
    ...(event.flyerUrl && { image: [event.flyerUrl] }),
    location: {
      '@type': 'Place',
      name: event.venue?.name ?? town,
      ...(event.venue && { url: `${ORIGIN}/luogo/${event.venue.id}` }),
      address: {
        '@type': 'PostalAddress',
        streetAddress: addressPrimary(event.address),
        addressLocality: town,
        ...(postalCode && { postalCode }),
        addressCountry: 'IT',
      },
      ...(event.latitude != null &&
        event.longitude != null && {
          geo: { '@type': 'GeoCoordinates', latitude: event.latitude, longitude: event.longitude },
        }),
    },
    ...(organizer && {
      organizer: { '@type': 'Organization', name: organizer.name, ...(organizerUrl && { url: organizerUrl }) },
    }),
    // Only a price that's known: a made-up one is worse than none.
    ...((event.free || event.price != null) && {
      offers: {
        '@type': 'Offer',
        price: event.free ? 0 : event.price,
        priceCurrency: event.currency ?? 'EUR',
        availability: 'https://schema.org/InStock',
        url,
      },
    }),
    ...(event.danceStyles.length && { keywords: event.danceStyles.join(', ') }),
  };
}
