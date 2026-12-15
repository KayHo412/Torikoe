export interface PedestrianReading {
  areaId: string;
  areaName: string;
  timestamp: string;
  peoplePer15Min: number;
}

/** Replaceable contract for simulated, CSV, or API-backed pedestrian readings. */
export interface PedestrianDataSource {
  readonly label: string;
  getReadings(): PedestrianReading[];
}
