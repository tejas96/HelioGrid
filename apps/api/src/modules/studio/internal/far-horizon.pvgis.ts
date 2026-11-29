import type { Coordinate } from '@heliogrid/domain';
import { z } from 'zod';
import { askPvgis, pvgisPoint } from '../../../common/pvgis';
import type { FarHorizonPoint, FarHorizonSource } from './site-surrounds';

const answerSchema = z.object({
  outputs: z.object({
    horizon_profile: z.array(z.object({ A: z.number(), H_hor: z.number() })),
  }),
});

/**
 * The far hills round a site from PVGIS's `printhorizon` (the EU's Joint Research Centre; free,
 * no key, worldwide from a terrain model), the same service the energy figures come from (§1).
 * A point over the sea is refused with a 400 that says so; any other refusal rejects.
 */
export class PvgisFarHorizon implements FarHorizonSource {
  async horizonAt(point: Coordinate): Promise<readonly FarHorizonPoint[] | null> {
    const answer = await askPvgis('printhorizon', pvgisPoint(point));
    if (answer === null) return null;
    const read = answerSchema.parse(answer);
    return read.outputs.horizon_profile.map((point) => ({
      bearingFromSouthDeg: point.A,
      elevationDeg: point.H_hor,
    }));
  }
}
