import {
  CITY_AREA_KM,
  CITY_VIEW_KM,
  MAP_REACH_KM,
  cityBounds,
  cityViewBounds,
  distanceKm,
  mapReach,
  parseCoordinates,
  pointInBounds,
} from './geo';

const MILANO = { latitude: 45.4642, longitude: 9.19 };

describe('cityViewBounds', () => {
  it('reaches CITY_VIEW_KM from the centre each way', () => {
    const box = cityViewBounds(MILANO);
    const centre = { lat: MILANO.latitude, lng: MILANO.longitude };
    expect(distanceKm(centre, { lat: box.maxLat, lng: MILANO.longitude })).toBeCloseTo(CITY_VIEW_KM, 0);
    expect(distanceKm(centre, { lat: MILANO.latitude, lng: box.maxLng })).toBeCloseTo(CITY_VIEW_KM, 0);
    expect(box.minLat).toBeCloseTo(2 * MILANO.latitude - box.maxLat, 10);
  });

  it('fits inside what the city loads (cityBounds)', () => {
    const view = cityViewBounds(MILANO);
    const area = cityBounds(MILANO);
    expect(CITY_VIEW_KM).toBeLessThan(CITY_AREA_KM);
    expect(view.minLat).toBeGreaterThan(area.minLat);
    expect(view.maxLat).toBeLessThan(area.maxLat);
    expect(view.minLng).toBeGreaterThan(area.minLng);
    expect(view.maxLng).toBeLessThan(area.maxLng);
  });
});

describe('mapReach', () => {
  it("holds the city's whole zone and its surroundings, not the next cities", () => {
    const reach = mapReach([MILANO])!;
    const area = cityBounds(MILANO);
    expect(reach.minLat).toBeLessThan(area.minLat);
    expect(reach.maxLng).toBeGreaterThan(area.maxLng);
    const centre = { lat: MILANO.latitude, lng: MILANO.longitude };
    expect(distanceKm(centre, { lat: reach.maxLat, lng: MILANO.longitude })).toBeCloseTo(MAP_REACH_KM, 0);
    expect(pointInBounds(reach, 45.6983, 9.6773)).toBe(true); // Bergamo
    expect(pointInBounds(reach, 45.0703, 7.6869)).toBe(false); // Torino
    expect(pointInBounds(reach, 45.5416, 10.2118)).toBe(false); // Brescia
  });

  it('holds every open city', () => {
    const roma = { latitude: 41.9028, longitude: 12.4964 };
    const reach = mapReach([MILANO, roma])!;
    expect(pointInBounds(reach, roma.latitude, roma.longitude)).toBe(true);
    expect(pointInBounds(reach, MILANO.latitude, MILANO.longitude)).toBe(true);
    const romaCentre = { lat: roma.latitude, lng: roma.longitude };
    expect(distanceKm(romaCentre, { lat: reach.minLat, lng: roma.longitude })).toBeCloseTo(MAP_REACH_KM, 0);
  });

  it('is null without open cities', () => {
    expect(mapReach([])).toBeNull();
  });
});

describe('parseCoordinates', () => {
  it.each([
    ['45.48812, 9.18923', { lat: 45.48812, lng: 9.18923 }],
    ['  45.48812,9.18923 ', { lat: 45.48812, lng: 9.18923 }],
    ['45.48812 9.18923', { lat: 45.48812, lng: 9.18923 }],
    ['-33.8688; 151.2093', { lat: -33.8688, lng: 151.2093 }],
  ])('reads %s as Google Maps copies it', (text, point) => {
    expect(parseCoordinates(text)).toEqual(point);
  });

  it.each(['', 'Via Roma 12', '45.48812', '45,48812, 9,18923', '95.1, 9.1', '45.1, 190.2'])(
    'refuses %s',
    (text) => {
      expect(parseCoordinates(text)).toBeNull();
    },
  );
});
