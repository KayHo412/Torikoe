import type { PedestrianDataSource, PedestrianReading } from './types.js';

/** Deterministic example readings. These are fabricated, not sensor data. */
export class SimulatedPedestrianDataSource implements PedestrianDataSource {
  readonly label = 'SIMULATED DATA';
  readonly isSimulated = true;

  getReadings(): PedestrianReading[] {
    const samples: Record<string, { areaName: string; counts: number[] }> = {
      'market-centre': { areaName: 'Market centre', counts: [108, 111, 109, 114, 117] },
      'east-walkway': { areaName: 'East walkway', counts: [68, 72, 78, 91, 114] },
      'south-entrance': { areaName: 'South entrance', counts: [49, 52, 55, 58, 61] },
    };
    const timestamps = ['09:30', '09:45', '10:00', '10:15', '10:30'];

    return Object.entries(samples).flatMap(([areaId, sample]) =>
      timestamps.map((timestamp, index): PedestrianReading => ({
        areaId,
        areaName: sample.areaName,
        timestamp,
        peoplePer15Min: sample.counts[index],
      })),
    );
  }
}
