import type { MapSlot, PedestrianDataSource, PedestrianReading } from './types.js';

/** Deterministic example readings. These are fabricated, not sensor data. */
export class SimulatedPedestrianDataSource implements PedestrianDataSource {
  readonly label = 'SIMULATED DATA';
  readonly isSimulated = true;

  getReadings(): PedestrianReading[] {
    const samples: Record<string, { areaName: string; mapSlot: MapSlot; counts: number[] }> = {
      'northwest-entrance': { areaName: 'Northwest Entrance', mapSlot: 'northwest-entrance', counts: [68, 72, 78, 91, 114] },
      'northeast-entrance': { areaName: 'Northeast Entrance', mapSlot: 'northeast-entrance', counts: [58, 62, 65, 69, 73] },
      'southeast-entrance': { areaName: 'Southeast Entrance', mapSlot: 'southeast-entrance', counts: [84, 88, 92, 95, 99] },
      'southwest-entrance': { areaName: 'Southwest Entrance', mapSlot: 'southwest-entrance', counts: [44, 46, 49, 52, 55] },
    };
    const timestamps = ['09:30', '09:45', '10:00', '10:15', '10:30'];

    return Object.entries(samples).flatMap(([areaId, sample]) =>
      timestamps.map((timestamp, index): PedestrianReading => ({
        areaId,
        areaName: sample.areaName,
        mapSlot: sample.mapSlot,
        timestamp,
        peoplePer15Min: sample.counts[index],
      })),
    );
  }
}
