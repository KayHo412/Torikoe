import type { MapSlot, SensorDefinition } from './types.js';

/**
 * Known Tampere Reality Twin sensor catalog compiled from the challenge sensor sheets:
 * - Kävelykatu (Tuomiokirkonkatu 30)
 * - Keskustori D (North/South walkways, bike lanes, roadway, bus counters)
 * - Downtown Tampere mini weather stations (Sensorihubi 8, 14, 15, 16, 18, 20, 24, 25, 32)
 *
 * Dropping any new CSV with one of these IDs into `backend/data/reality-twin/` automatically
 * maps it to the right corridor, direction, and unit. Unknown IDs also work via fallback.
 */
const KNOWN_SENSORS: SensorDefinition[] = [
  // --- Kävelykatu: Tuomiokirkonkatu 30 ---
  {
    sensorId: 'BrJbv5W7ta9L1TNfxm3Wr3xoK8zUM7cJ',
    areaId: 'tuomiokirkonkatu-30-northbound',
    areaName: 'Tuomiokirkonkatu 30 (Northbound)',
    shortName: 'Tuomiokirkonkatu (N)',
    kind: 'pedestrian',
    corridorGroup: 'kavelykatu',
    direction: 'northbound',
    mapSlot: 'east-street',
    unit: 'people / 15 min',
    oppositeAreaId: 'tuomiokirkonkatu-30-southbound',
  },
  {
    sensorId: 'sE_USiR5q5K9dY30oNL1TO4Yv-FdlfEO',
    areaId: 'tuomiokirkonkatu-30-southbound',
    areaName: 'Tuomiokirkonkatu 30 (Southbound)',
    shortName: 'Tuomiokirkonkatu (S)',
    kind: 'pedestrian',
    corridorGroup: 'kavelykatu',
    direction: 'southbound',
    mapSlot: 'east-street',
    unit: 'people / 15 min',
    oppositeAreaId: 'tuomiokirkonkatu-30-northbound',
  },

  // --- Keskustori D: Pedestrian Walkways ---
  {
    sensorId: 'rnYHA9o1AJL-7YE6UkAK0MmY_hXPv6pv',
    areaId: 'keskustori-d-north-westbound',
    areaName: 'Keskustori D · North Walkway (W)',
    shortName: 'North Walkway (W)',
    kind: 'pedestrian',
    corridorGroup: 'keskustori-d',
    direction: 'westbound',
    mapSlot: 'north-walkway',
    unit: 'people / 15 min',
    oppositeAreaId: 'keskustori-d-south-eastbound',
  },
  {
    sensorId: 'liAlaz8wJ7Dx7wH0OerewodmncSZc0dn',
    areaId: 'keskustori-d-north-eastbound',
    areaName: 'Keskustori D · North Walkway (E)',
    shortName: 'North Walkway (E)',
    kind: 'pedestrian',
    corridorGroup: 'keskustori-d',
    direction: 'eastbound',
    mapSlot: 'north-walkway',
    unit: 'people / 15 min',
    oppositeAreaId: 'keskustori-d-south-eastbound',
  },
  {
    sensorId: 'Mw9V6GMqu-RXcz92Z64OT3n33bxCbq6F',
    areaId: 'keskustori-d-south-eastbound',
    areaName: 'Keskustori D · South Walkway (E)',
    shortName: 'South Walkway (E)',
    kind: 'pedestrian',
    corridorGroup: 'keskustori-d',
    direction: 'eastbound',
    mapSlot: 'south-walkway',
    unit: 'people / 15 min',
    oppositeAreaId: 'keskustori-d-north-westbound',
  },
  {
    sensorId: 'UkB66krGOXiDKFNIM-JSpeLnechBphm2',
    areaId: 'keskustori-d-south-westbound',
    areaName: 'Keskustori D · South Walkway (W)',
    shortName: 'South Walkway (W)',
    kind: 'pedestrian',
    corridorGroup: 'keskustori-d',
    direction: 'westbound',
    mapSlot: 'south-walkway',
    unit: 'people / 15 min',
    oppositeAreaId: 'keskustori-d-north-westbound',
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
    sensorId: 'MmgQfFWJYPfwd6ZkLflcPu5HbGC7cRQt',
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

const FALLBACK_SLOTS: MapSlot[] = ['west-corridor', 'center-plaza', 'north-walkway', 'south-walkway', 'east-street'];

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
