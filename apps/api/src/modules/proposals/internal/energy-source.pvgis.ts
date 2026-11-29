import type { EnergyAnswer, EnergySourceOfRecord, SunEnergyAnswer } from '@heliogrid/contracts';
import { type Coordinate, ENERGY_DATABASES, type EnergyDatabase } from '@heliogrid/domain';
import { z } from 'zod';
import { askPvgis, pvgisPoint } from '../../../common/pvgis';

/**
 * PVGIS, the energy source of record (`F8-08`, `T-M06-033`): the European Commission's free
 * public service, asked with no account and no key. One point in; what 1 kWp of crystalline
 * silicon generates there each month, facing the equator at the optimal tilt, at ZERO system loss —
 * step 4's efficiency is applied once, by domain, so losses are never taken twice.
 *
 * A fixed timeout and no retry (`common/pvgis.ts`): a source that does not answer in time is not
 * waited for, and the step fills from the built-in estimate with its own label (`F8-10`).
 */
const answerSchema = z.object({
  inputs: z.object({ meteo_data: z.object({ radiation_db: z.string() }) }),
  outputs: z.object({
    monthly: z.object({
      fixed: z.array(z.object({ month: z.number().int(), E_m: z.number().nonnegative() })),
    }),
  }),
});

const MONTHS = 12;

const yearSchema = z.object({
  inputs: z.object({ meteo_data: z.object({ radiation_db: z.string() }) }),
  outputs: z.object({
    totals: z.object({ fixed: z.object({ E_y: z.number().nonnegative() }) }),
  }),
});

const monthlyRadiationSchema = z.object({
  outputs: z.object({
    monthly: z
      .array(z.object({ 'H(h)_m': z.number().nonnegative(), Kd: z.number().min(0).max(1) }))
      .min(1),
  }),
});

/** `PVGIS-ERA5` names the database `ERA5`; one this product does not know is no answer it can label. */
function databaseOf(named: string): EnergyDatabase {
  const database = ENERGY_DATABASES.find((known) => named.toUpperCase().endsWith(known));
  if (database === undefined)
    throw new Error(`PVGIS answered from a database unknown here: ${named}`);
  return database;
}

export class PvgisEnergySource implements EnergySourceOfRecord {
  async monthlyYield(point: Coordinate): Promise<EnergyAnswer> {
    const reply = await askPvgis('PVcalc', {
      ...pvgisPoint(point),
      peakpower: '1',
      loss: '0',
      optimalinclination: '1',
      aspect: '0',
    });
    // Step 4 has no "none here": a point over the sea is a source that did not answer it.
    if (reply === null) throw new Error('PVGIS holds no data over the sea');
    const answer = answerSchema.parse(reply);
    const months = [...answer.outputs.monthly.fixed].sort((a, b) => a.month - b.month);
    if (months.length !== MONTHS) throw new Error(`PVGIS answered ${months.length} months`);
    return {
      database: databaseOf(answer.inputs.meteo_data.radiation_db),
      yieldPerKwp: months.map((month) => month.E_m),
    };
  }

  /**
   * The studio's Sunlight (`T-M05-002g`): the year of 1 kWp with the far hills LEFT OUT
   * (`usehorizon=0`; Sunlight counts them from the horizon, so they are never taken twice), and the
   * sky's share of a level roof's light over every month PVGIS holds, each month weighed by its
   * light. Both calls at once; either failing fails the answer, since half of it is no answer.
   */
  async sunEnergyAt(point: Coordinate): Promise<SunEnergyAnswer | null> {
    // Both with the far hills left out: PVGIS counts them by default, in the year AND in the sky's
    // share (Manali: 0.336 with them, 0.322 without), and Sunlight counts them itself.
    const [yearAnswer, monthsAnswer] = await Promise.all([
      askPvgis('PVcalc', {
        ...pvgisPoint(point),
        peakpower: '1',
        loss: '0',
        optimalinclination: '1',
        aspect: '0',
        usehorizon: '0',
      }),
      askPvgis('MRcalc', { ...pvgisPoint(point), horirrad: '1', d2g: '1', usehorizon: '0' }),
    ]);
    if (yearAnswer === null || monthsAnswer === null) return null;
    const read = yearSchema.parse(yearAnswer);
    const light = monthlyRadiationSchema.parse(monthsAnswer).outputs.monthly;
    const total = light.reduce((sum, month) => sum + month['H(h)_m'], 0);
    if (total <= 0) throw new Error('PVGIS answered a year with no light');
    const sky = light.reduce((sum, month) => sum + month['H(h)_m'] * month.Kd, 0);
    return {
      database: databaseOf(read.inputs.meteo_data.radiation_db),
      yearKwhPerKwp: read.outputs.totals.fixed.E_y,
      skyShare: sky / total,
    };
  }
}
