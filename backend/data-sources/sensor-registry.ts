import type { MapSlot, SensorDefinition } from './types.js';

/**
 * Known Tampere Reality Twin sensor catalog compiled from the challenge sensor sheets:
 * - Joulutori Entrances (Keskustori D walkways mapped to NW / NE / SE / SW entrances)
 * - Keskustori D (bike lanes, roadway, bus counters)
 * - Downtown Tampere mini weather stations (Sensorihubi 8, 14, 15, 16, 18, 20, 24, 25, 32)
 *
 * Dropping any new CSV with one of these IDs into `backend/data/reality-twin/` automatically
 * maps it to the right entrance, direction, and unit. Unknown IDs also work via fallback.
 */
const KNOWN_SENSORS: SensorDefinition[] = [
  // --- Tampereen Joulutori: 4 Official Entrances (Keskustori D Pedestrian Walkways) ---
  {
    sensorId: 'rnYHA9o1AJL-7YE6UkAK0MmY_hXPv6pv',
    areaId: 'northwest-entrance',
    areaName: 'Northwest Entrance',
    shortName: 'Northwest Entrance',
    kind: 'pedestrian',
    corridorGroup: 'joulutori-entrances',
    direction: 'westbound',
    mapSlot: 'northwest-entrance',
    unit: 'people / 15 min',
    oppositeAreaId: 'southeast-entrance',
  },
  {
    sensorId: 'liAlaz8wJ7Dx7wH0OerewodmncSZc0dn',
    areaId: 'northeast-entrance',
    areaName: 'Northeast Entrance',
    shortName: 'Northeast Entrance',
    kind: 'pedestrian',
    corridorGroup: 'joulutori-entrances',
    direction: 'eastbound',
    mapSlot: 'northeast-entrance',
    unit: 'people / 15 min',
    oppositeAreaId: 'southeast-entrance',
  },
  {
    sensorId: 'Mw9V6GMqu-RXcz92Z64OT3n33bxCbq6F',
    areaId: 'southeast-entrance',
    areaName: 'Southeast Entrance',
    shortName: 'Southeast Entrance',
    kind: 'pedestrian',
    corridorGroup: 'joulutori-entrances',
    direction: 'eastbound',
    mapSlot: 'southeast-entrance',
    unit: 'people / 15 min',
    oppositeAreaId: 'northwest-entrance',
  },
  {
    sensorId: 'UkB66krGOXiDKFNIM-JSpeLnechBphm2',
    areaId: 'southwest-entrance',
    areaName: 'Southwest Entrance',
    shortName: 'Southwest Entrance',
    kind: 'pedestrian',
    corridorGroup: 'joulutori-entrances',
    direction: 'westbound',
    mapSlot: 'southwest-entrance',
    unit: 'people / 15 min',
    oppositeAreaId: 'northwest-entrance',
  },

  // --- Keskustori D: Bike Lanes (pedestrian spillover & cyclists) ---
  {
    sensorId: '3-XFs3tUre8jHz6fhUlqiFubIVInqDJG',
    areaId: 'keskustori-d-south-bike-ped-east',
    areaName: 'Keskustori D · South Bike Lane (E)',
    shortName: 'South Bike Lane (E)',
    kind: 'pedestrian',
    corridorGroup: 'keskustori-d',
    direction: 'eastbound',
    mapSlot: 'south-bike',
    unit: 'people / 15 min',
  },
  {
    sensorId: 'nI0MjgqKwhKrKKaPDIqstUSiCcWwkGam',
    areaId: 'keskustori-d-south-bike-ped-west',
    areaName: 'Keskustori D · South Bike Lane (W)',
    shortName: 'South Bike Lane (W)',
    kind: 'pedestrian',
    corridorGroup: 'keskustori-d',
    direction: 'westbound',
    mapSlot: 'south-bike',
    unit: 'people / 15 min',
  },
  {
    sensorId: 'aLUwpXtIJuAvXFGjg1UGMW_Nkr5vT6pi',
    areaId: 'keskustori-d-north-bike-ped-east',
    areaName: 'Keskustori D · North Bike Lane (E)',
    shortName: 'North Bike Lane (E)',
    kind: 'pedestrian',
    corridorGroup: 'keskustori-d',
    direction: 'eastbound',
    mapSlot: 'north-bike',
    unit: 'people / 15 min',
  },
  {
    sensorId: 'Ywlt1XETIicio2S6dmuYhrk60sGHHWiA',
    areaId: 'keskustori-d-north-bike-ped-west',
    areaName: 'Keskustori D · North Bike Lane (W)',
    shortName: 'North Bike Lane (W)',
    kind: 'pedestrian',
    corridorGroup: 'keskustori-d',
    direction: 'westbound',
    mapSlot: 'north-bike',
    unit: 'people / 15 min',
  },

  // --- Keskustori D: Roadway (pedestrians & buses) ---
  {
    sensorId: '2HGsi1TUEtHxZwrcsMyUpj3zthNX0VOo',
    areaId: 'keskustori-d-roadway-ped-east',
    areaName: 'Keskustori D · Roadway (E)',
    shortName: 'Roadway (E)',
    kind: 'roadway_pedestrian',
    corridorGroup: 'keskustori-d',
    direction: 'eastbound',
    mapSlot: 'center-plaza',
    unit: 'people / 15 min',
  },
  {
    sensorId: 'NDoviVGwWEfhCQHTLFIJYsFgN5Y5Hoq9',
    areaId: 'keskustori-d-roadway-ped-west',
    areaName: 'Keskustori D · Roadway (W)',
    shortName: 'Roadway (W)',
    kind: 'roadway_pedestrian',
    corridorGroup: 'keskustori-d',
    direction: 'westbound',
    mapSlot: 'center-plaza',
    unit: 'people / 15 min',
  },
  {
    sensorId: 'MmgQfFWJYPfwd6ZkLfIcPu5HbGC7cRQt',
    areaId: 'keskustori-d-roadway-bus-east',
    areaName: 'Keskustori D · Buses (E)',
    shortName: 'Buses (E)',
    kind: 'bus',
    corridorGroup: 'keskustori-d',
    direction: 'eastbound',
    mapSlot: 'center-plaza',
    unit: 'buses / 15 min',
  },
  {
    sensorId: 'F3LCWiIN1siURoaboSFW6svs5s8p8wPP',
    areaId: 'keskustori-d-roadway-bus-west',
    areaName: 'Keskustori D · Buses (W)',
    shortName: 'Buses (W)',
    kind: 'bus',
    corridorGroup: 'keskustori-d',
    direction: 'westbound',
    mapSlot: 'center-plaza',
    unit: 'buses / 15 min',
  },
  {
    sensorId: 'tb5249Ezeq-MOI4krTrwDxTLVKDXsjLR',
    areaId: 'keskustori-d-roadway-tram-east',
    areaName: 'Keskustori D · Trams / Ratikka (E)',
    shortName: 'Trams (E)',
    kind: 'tram',
    corridorGroup: 'keskustori-d',
    direction: 'eastbound',
    mapSlot: 'center-plaza',
    unit: 'trams / 15 min',
  },
  {
    sensorId: 'E7kGzyg_WGSiknl6lGimN2LcUTYaHDvC',
    areaId: 'keskustori-d-roadway-car-east',
    areaName: 'Keskustori D · Cars (E)',
    shortName: 'Cars (E)',
    kind: 'car',
    corridorGroup: 'keskustori-d',
    direction: 'eastbound',
    mapSlot: 'center-plaza',
    unit: 'cars / 15 min',
  },

  // --- Downtown Tampere Mini Weather Stations (Sensorihubi) ---
  // Sensorihubi 20 (primary exported station)
  {
    sensorId: 'RASwrkIjWpAZmRU5_wsxuIlsXa7QrhIg',
    areaId: 'sensorihubi-20-temp',
    areaName: 'Sensorihubi 20 · Temperature',
    shortName: 'Sensorihubi 20',
    kind: 'weather_temp',
    corridorGroup: 'downtown-weather',
    direction: 'ambient',
    mapSlot: 'ambient',
    unit: 'C',
  },
  {
    sensorId: '9gDy2uz7Iz_sx7hSTfdDXhtkOgZG71Yy',
    areaId: 'sensorihubi-20-wind-2m',
    areaName: 'Sensorihubi 20 · Wind Speed (2m avg)',
    shortName: 'Sensorihubi 20',
    kind: 'weather_wind',
    corridorGroup: 'downtown-weather',
    direction: 'ambient',
    mapSlot: 'ambient',
    unit: 'm/s',
  },
  {
    sensorId: 'eABNVAgCC2gl_joA4l6h8Fx4XdGDIAQP',
    areaId: 'sensorihubi-20-wind-10m',
    areaName: 'Sensorihubi 20 · Wind Speed (10m avg)',
    shortName: 'Sensorihubi 20',
    kind: 'weather_wind',
    corridorGroup: 'downtown-weather',
    direction: 'ambient',
    mapSlot: 'ambient',
    unit: 'm/s',
  },
  {
    sensorId: 'jtHc01ra4URRGIkwMjaUINa-lh_D7pro',
    areaId: 'sensorihubi-20-wind-chill',
    areaName: 'Sensorihubi 20 · Wind Chill',
    shortName: 'Sensorihubi 20',
    kind: 'weather_wind_chill',
    corridorGroup: 'downtown-weather',
    direction: 'ambient',
    mapSlot: 'ambient',
    unit: 'C',
  },

  // Additional downtown Sensorihubi temperature stations (ready for future CSV drops)
  {
    sensorId: 'YnFMJ-Iw8EcYnhu3hHPa_zV-GDpR4Inn',
    areaId: 'sensorihubi-8-temp',
    areaName: 'Sensorihubi 8 · Temperature',
    shortName: 'Sensorihubi 8',
    kind: 'weather_temp',
    corridorGroup: 'downtown-weather',
    direction: 'ambient',
    mapSlot: 'ambient',
    unit: 'C',
  },
  {
    sensorId: 'jh7OU0g3fitXseZXmXVBTDRHl3S9QEms',
    areaId: 'sensorihubi-14-temp',
    areaName: 'Sensorihubi 14 · Temperature',
    shortName: 'Sensorihubi 14',
    kind: 'weather_temp',
    corridorGroup: 'downtown-weather',
    direction: 'ambient',
    mapSlot: 'ambient',
    unit: 'C',
  },
  {
    sensorId: 'uuT-izT1VWTKlVgv0rpFieb-VEGpOH6T',
    areaId: 'sensorihubi-15-temp',
    areaName: 'Sensorihubi 15 · Temperature',
    shortName: 'Sensorihubi 15',
    kind: 'weather_temp',
    corridorGroup: 'downtown-weather',
    direction: 'ambient',
    mapSlot: 'ambient',
    unit: 'C',
  },
  {
    sensorId: 'liZwgpHiloeOXMFCPUQpIXjKlprMpxYQ',
    areaId: 'sensorihubi-16-temp',
    areaName: 'Sensorihubi 16 · Temperature',
    shortName: 'Sensorihubi 16',
    kind: 'weather_temp',
    corridorGroup: 'downtown-weather',
    direction: 'ambient',
    mapSlot: 'ambient',
    unit: 'C',
  },
  {
    sensorId: '3aqR6O5tnrMpPDn47LhDHSo-7gluRwZu',
    areaId: 'sensorihubi-18-temp',
    areaName: 'Sensorihubi 18 · Temperature',
    shortName: 'Sensorihubi 18',
    kind: 'weather_temp',
    corridorGroup: 'downtown-weather',
    direction: 'ambient',
    mapSlot: 'ambient',
    unit: 'C',
  },
  {
    sensorId: 'jJeyPKM0oeoLOhKSWzl2W3XN3nJ5vCSm',
    areaId: 'sensorihubi-24-temp',
    areaName: 'Sensorihubi 24 · Temperature',
    shortName: 'Sensorihubi 24',
    kind: 'weather_temp',
    corridorGroup: 'downtown-weather',
    direction: 'ambient',
    mapSlot: 'ambient',
    unit: 'C',
  },
  {
    sensorId: 'bYC-NdcDXIF21PIFVqCcfEIMy36RANKx',
    areaId: 'sensorihubi-25-temp',
    areaName: 'Sensorihubi 25 · Temperature',
    shortName: 'Sensorihubi 25',
    kind: 'weather_temp',
    corridorGroup: 'downtown-weather',
    direction: 'ambient',
    mapSlot: 'ambient',
    unit: 'C',
  },
  {
    sensorId: 'pRPg2FtnFXsRWv-UZvxSxbsedY5LUIdw',
    areaId: 'sensorihubi-32-temp',
    areaName: 'Sensorihubi 32 · Temperature',
    shortName: 'Sensorihubi 32',
    kind: 'weather_temp',
    corridorGroup: 'downtown-weather',
    direction: 'ambient',
    mapSlot: 'ambient',
    unit: 'C',
  },
];

const BY_SENSOR_ID = new Map<string, SensorDefinition>(
  KNOWN_SENSORS.map((sensor) => [sensor.sensorId, sensor]),
);

const BY_AREA_ID = new Map<string, SensorDefinition>(
  KNOWN_SENSORS.map((sensor) => [sensor.areaId, sensor]),
);

const FALLBACK_SLOTS: MapSlot[] = [
  'northwest-entrance',
  'northeast-entrance',
  'southeast-entrance',
  'southwest-entrance',
  'center-plaza',
];

export function lookupSensor(sensorId: string, unitHint = '', fallbackIndex = 0): {
  definition: SensorDefinition;
  registered: boolean;
} {
  const existing = BY_SENSOR_ID.get(sensorId);
  if (existing) {
    return { definition: existing, registered: true };
  }

  const normalizedUnit = unitHint.trim().toLowerCase();
  const isTemp = normalizedUnit === 'c' || normalizedUnit === '°c';
  const isWind = normalizedUnit === 'm/s';
  const shortId = sensorId.slice(0, 8);

  return {
    registered: false,
    definition: {
      sensorId,
      areaId: `sensor-${shortId.toLowerCase()}`,
      areaName: isTemp
        ? `Weather Station (${shortId}) · Temp`
        : isWind
          ? `Weather Station (${shortId}) · Wind`
          : `Corridor Sensor (${shortId})`,
      shortName: `Sensor ${shortId}`,
      kind: isTemp ? 'weather_temp' : isWind ? 'weather_wind' : 'pedestrian',
      corridorGroup: isTemp || isWind ? 'downtown-weather' : 'unregistered',
      direction: isTemp || isWind ? 'ambient' : undefined,
      mapSlot: isTemp || isWind ? 'ambient' : FALLBACK_SLOTS[fallbackIndex % FALLBACK_SLOTS.length],
      unit: unitHint || 'people / 15 min',
    },
  };
}

export function lookupByAreaId(areaId: string): SensorDefinition | undefined {
  return BY_AREA_ID.get(areaId);
}
