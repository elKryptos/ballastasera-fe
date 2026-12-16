import { EventCardDto, EventDetailDto } from '../models/event.model';
import { ORIGIN, clip } from '../services/seo.service';
import { addressPrimary, addressTown, instagramUrl } from './event-format';

/** What a night's page tells Google about it as data (schema.org/DanceEvent, an Event): the name,
 * when, where, the flyer, who puts it on and the price. It's what puts a night in Google's own list
 * of events for a search like "serate bachata Milano", with its date beside it. */
export function eventStructuredData(event: EventDetailDto): Record<string, unknown> {
  const organizer = event.organizer;
  const organizerUrl = organizer?.website || (organizer?.instagram ? instagramUrl(organizer.instagram) : null);
  return {
    '@context': 'https://schema.org',
    ...danceEvent(event, {
      town: addressTown(event.address) ?? event.cityName,
      venue: event.venue && { name: event.venue.name, url: `${ORIGIN}/luogo/${event.venue.id}` },
      organizer: organizer && { name: organizer.name, url: organizerUrl },
      description: event.description,
    }),
  };
}

/** A page's list of nights for Google (schema.org/ItemList of DanceEvents), as the Capodanno page
 * lists the 31st's: each with what its row knows, and the link to its own page, which says the rest.
 * `city` is the town of a night whose address doesn't say one. */
export function nightsStructuredData(
  list: { name: string; path: string },
  events: EventCardDto[],
  city: string,
): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: list.name,
    url: `${ORIGIN}${list.path}`,
    numberOfItems: events.length,
    itemListElement: events.map((event, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      item: danceEvent(event, {
        town: addressTown(event.address) ?? city,
        venue: event.venueName ? { name: event.venueName } : null,
        organizer: event.organizerName
          ? { name: event.organizerName, url: event.organizerInstagram ? instagramUrl(event.organizerInstagram) : null }
          : null,
      }),
    })),
  };
}

/** What a night and a list's row both know about it. */
type Night = Pick<
  EventDetailDto,
  'id' | 'title' | 'startAt' | 'endAt' | 'status' | 'flyerUrl' | 'address' | 'free' | 'price' | 'currency' | 'danceStyles'
> & { latitude: number | null; longitude: number | null };

/** What only some know, or know differently: where it is, who puts it on, what it says of itself. */
interface NightContext {
  town: string;
  venue: { name: string; url?: string } | null;
  organizer: { name: string; url: string | null } | null;
  description?: string | null;
}

/** The DanceEvent itself, without its @context: a page's own, or an item of a list. */
function danceEvent(event: Night, { town, venue, organizer, description }: NightContext): Record<string, unknown> {
  const url = `${ORIGIN}/evento/${event.id}`;
  const postalCode = event.address.match(/\b\d{5}\b/)?.[0];

  return {
    '@type': 'DanceEvent',
    '@id': `${url}#event`,
    url,
    name: event.title,
    ...(description && { description: clip(description, 500) }),
    startDate: event.startAt,
    ...(event.endAt && { endDate: event.endAt }),
    eventStatus: `https://schema.org/${event.status === 'CANCELLED' ? 'EventCancelled' : 'EventScheduled'}`,
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    inLanguage: 'it-IT',
    ...(event.flyerUrl && { image: [event.flyerUrl] }),
    location: {
      '@type': 'Place',
      name: venue?.name ?? town,
      ...(venue?.url && { url: venue.url }),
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
      organizer: { '@type': 'Organization', name: organizer.name, ...(organizer.url && { url: organizer.url }) },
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
