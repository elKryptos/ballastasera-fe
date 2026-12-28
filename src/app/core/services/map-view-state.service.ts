import { Service } from '@angular/core';
import { VenueType } from '../models/venue.model';

/** A night shown on the map: its street and the ones around. */
const EVENT_ZOOM = 16;

/**
 * The map's pan position and open pin, shared with the pages that send the
 * visitor to /mappa. MapPage itself survives navigating away
 * (KeepAliveReuseStrategy), so this is what an event's page writes to point
 * the map at that event (openOnMap) — read by MapPage when it's first built
 * and whenever it's reattached. In-memory only, on purpose: it doesn't need to
 * survive a page reload or become a shareable link.
 */
@Service()
export class MapViewStateService {
  center: [number, number] | null = null;
  zoom: number | null = null;
  selectedEventId: string | null = null;
  /** Set by the schools list's Mappa: the map switches to the layer of what
   * the list shows — its Scuole layer, or every place — when it next shows,
   * and clears this. A one-off, unlike the view. */
  venueLayer: 'schools' | 'venues' | null = null;
  /** Set by a venue's page (a tap on its mini-map): the map shows that
   * venue's layer and opens its card once its badge is drawn. A one-off too. */
  openVenue: { id: string; type: VenueType } | null = null;

  /** A night or a venue was written since the map last asked (eventCacheInterceptor): its pins may be
   * old, so the map asks again when it next shows, and clears this. */
  stale = false;

  /** Points the map at a night, its card open (restoreSelectedEvent in map.ts), close enough to see its
   * street: an event's page and the Serate tab's quick actions, right before going to /mappa. */
  showEvent(event: { id: string; latitude: number; longitude: number }): void {
    this.center = [event.latitude, event.longitude];
    this.zoom = EVENT_ZOOM;
    this.selectedEventId = event.id;
  }
}
