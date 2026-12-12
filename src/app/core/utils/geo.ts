import { MILAN_CENTER } from '../config/map-pins';
import { CityDto } from '../models/city.model';
import type { MapBounds } from '../services/events.service';

export interface GeoPoint {
  lat: number;
  lng: number;
}

const EARTH_RADIUS_KM = 6371;
const KM_PER_DEGREE = (Math.PI * EARTH_RADIUS_KM) / 180;

const toRad = (deg: number): number => (deg * Math.PI) / 180;

/** A point as Google Maps copies it ("45.48812, 9.18923"), or with a space or a semicolon between
 * the two. Null when it isn't a point on Earth. */
export function parseCoordinates(text: string): GeoPoint | null {
  const match = text.trim().match(/^(-?\d{1,3}(?:\.\d+)?)\s*[,;\s]\s*(-?\d{1,3}(?:\.\d+)?)$/);
  if (!match) return null;
  const lat = Number(match[1]);
  const lng = Number(match[2]);
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;
}

/** Straight-line (haversine) distance — what "1,2 km" on a card means. */
export function distanceKm(a: GeoPoint, b: GeoPoint): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(h));
}

/** "850 m", "1,2 km", "14 km". */
export function formatDistance(km: number): string {
  if (km < 1) return `${Math.max(50, Math.round((km * 1000) / 50) * 50)} m`;
  if (km < 10) return `${km.toFixed(1).replace('.', ',')} km`;
  return `${Math.round(km)} km`;
}

export function boundsCenter(bounds: MapBounds): GeoPoint {
  return { lat: (bounds.minLat + bounds.maxLat) / 2, lng: (bounds.minLng + bounds.maxLng) / 2 };
}

export function pointInBounds(bounds: MapBounds, lat: number, lng: number): boolean {
  return lat >= bounds.minLat && lat <= bounds.maxLat && lng >= bounds.minLng && lng <= bounds.maxLng;
}

/** Whether `inner` lies within `outer`, letting up to `tolerance` (a share of
 * inner's own width/height) stick out on each side — so the small pan that
 * centres a tapped pin doesn't count as leaving the searched area. */
export function boundsContain(outer: MapBounds, inner: MapBounds, tolerance = 0): boolean {
  const latSlack = (inner.maxLat - inner.minLat) * tolerance;
  const lngSlack = (inner.maxLng - inner.minLng) * tolerance;
  return (
    inner.minLat >= outer.minLat - latSlack &&
    inner.maxLat <= outer.maxLat + latSlack &&
    inner.minLng >= outer.minLng - lngSlack &&
    inner.maxLng <= outer.maxLng + lngSlack
  );
}

/** The smallest box holding both. */
export function boundsUnion(a: MapBounds, b: MapBounds): MapBounds {
  return {
    minLat: Math.min(a.minLat, b.minLat),
    maxLat: Math.max(a.maxLat, b.maxLat),
    minLng: Math.min(a.minLng, b.minLng),
    maxLng: Math.max(a.maxLng, b.maxLng),
  };
}

export function boundsEqual(a: MapBounds, b: MapBounds): boolean {
  return a.minLat === b.minLat && a.maxLat === b.maxLat && a.minLng === b.minLng && a.maxLng === b.maxLng;
}

/** The active city closest to `point`, if one is within `maxKm` — a map
 * looking at the countryside belongs to no city. */
export function nearestCity(cities: CityDto[], point: GeoPoint, maxKm = 40): CityDto | null {
  let best: CityDto | null = null;
  let bestKm = maxKm;
  for (const city of cities) {
    const km = distanceKm(point, { lat: city.latitude, lng: city.longitude });
    if (km <= bestKm) {
      best = city;
      bestKm = km;
    }
  }
  return best;
}

/** The city a list opens on (/lista, /scuole): the one the map was last
 * looking at, else the visitor's, else Milano. */
export function startingCity(
  cities: CityDto[],
  mapCenter: [number, number] | null,
  position: GeoPoint | null,
): CityDto {
  const from = mapCenter ? { lat: mapCenter[0], lng: mapCenter[1] } : (position ?? { lat: MILAN_CENTER[0], lng: MILAN_CENTER[1] });
  return nearestCity(cities, from, Infinity) ?? cities[0];
}

/** How far a city's events reach: its province too. Nights out in the
 * hinterland (Brianza, 20+ km from Milano's centre) belong to the city. Also
 * how near the GPS must fall to an "in arrivo" city for its notice (citta-plan.md C6). */
export const CITY_AREA_KM = 50;

/** How much of a city the map opens on (citta-plan.md C6c): its centre and hinterland, zoom 9.5 on most
 * phones, 10.5 on a desktop. Zoom 11 on the centre made Milano look empty; 35 km (zoom 9, every venue in
 * view on a phone) too far out. On a phone Busto Arsizio's, ~29 km west, sits at the edge; on a desktop
 * it's in view. */
export const CITY_VIEW_KM = 28;

/** Box reaching CITY_AREA_KM from a city's centre each way — what /lista asks
 * the backend for. /lista adds the city's id on top, so another
 * city inside the box stays out. A tighter box (it was ~12 km) silently left
 * the hinterland's nights out of "in tutta Milano". */
export function cityBounds(city: Pick<CityDto, 'latitude' | 'longitude'>): MapBounds {
  return boxAround(city, CITY_AREA_KM);
}

/** Box reaching CITY_VIEW_KM from a city's centre each way: what the map fits
 * when it opens on a city. Smaller than cityBounds, which is what's loaded. */
export function cityViewBounds(city: Pick<CityDto, 'latitude' | 'longitude'>): MapBounds {
  return boxAround(city, CITY_VIEW_KM);
}

/** How far from an open city the map can be panned (citta-plan.md C7): the city's zone (CITY_AREA_KM)
 * with room around its edge. The map searches whatever is on screen, so a venue past this would never
 * show: Milano's farthest is 34 km out (8/12/2026). Raise it if a city gets venues further away. */
export const MAP_REACH_KM = 70;

/** The part of the world the map can show while it's on `city`: MAP_REACH_KM around it. One city at a
 * time, never a box around them all: that one held everything between Torino and Roma, and a phone
 * zoomed out over half of Italy, panned to the other cities and couldn't centre its own. */
export function cityReach(city: Pick<CityDto, 'latitude' | 'longitude'>): MapBounds {
  return boxAround(city, MAP_REACH_KM);
}

function boxAround(city: Pick<CityDto, 'latitude' | 'longitude'>, km: number): MapBounds {
  const dLat = km / KM_PER_DEGREE;
  // A degree of longitude shrinks with the latitude.
  const dLng = km / (KM_PER_DEGREE * Math.cos(toRad(city.latitude)));
  return {
    minLat: city.latitude - dLat,
    maxLat: city.latitude + dLat,
    minLng: city.longitude - dLng,
    maxLng: city.longitude + dLng,
  };
}
