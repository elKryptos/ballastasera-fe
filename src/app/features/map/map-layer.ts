/** What the map shows: event pins (the default), venue badges only, the
 * schools among them only, or events and venues both. */
export type MapLayer = 'events' | 'venues' | 'schools' | 'both';

/** Filtri's "Sulla mappa": the nights (the default), everything, or every place without the nights.
 * Schools alone aren't among them: /scuole's Mappa opens on them (MapViewStateService), and their
 * chip says so. */
export const LAYER_OPTIONS: { value: MapLayer; label: string }[] = [
  { value: 'events', label: 'Serate' },
  { value: 'both', label: 'Tutto' },
  { value: 'venues', label: 'Locali e scuole' },
];

/** Under "Sulla mappa": what's on the map. */
export const LAYER_HINTS: Record<MapLayer, string> = {
  events: 'Solo le serate.',
  both: 'Serate, locali e scuole insieme.',
  venues: 'Tutti i locali e le scuole, senza le serate.',
  schools: 'Solo le scuole, senza le serate.',
};

/** Active-filter chip for a non-default layer (the default shows none): removed, the nights alone. */
export const LAYER_CHIPS: Record<MapLayer, string | null> = {
  events: null,
  venues: 'Solo locali e scuole',
  schools: 'Solo scuole',
  both: 'Serate, locali e scuole',
};

/** Event pins on this layer. */
export function layerShowsEvents(layer: MapLayer): boolean {
  return layer === 'events' || layer === 'both';
}
