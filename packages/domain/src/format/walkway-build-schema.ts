import { z } from 'zod';
import { STEEL_USE_DAYS } from './steel-ranges';

/**
 * `pack.formats.steel.walkway.build` as a row stores it (`T-M05-005`, §7.6): what a walkway is built of
 * and how close its supports stand. A row stored before it reads the code's start, whole.
 */

const metres = z.number().min(0).max(20);
const degrees = z.number().min(0).max(90);
const kgM2 = z.number().positive().max(500);
const sectionKey = z.string().min(1).max(40);

export const walkwayBuildSchema = z.object({
  gratingSpanM: metres,
  stringerSpanM: metres,
  gratingStockM: metres,
  kgM2: z.object({ frp: kgM2, aluminium: kgM2, gi: kgM2, rubber: kgM2, concrete: kgM2 }),
  stringer: sectionKey,
  railPipe: sectionKey,
  postEveryM: metres,
  stepEveryM: metres,
  seamClampEveryM: metres,
  cleatsFromDeg: degrees,
  stepsFromDeg: degrees,
  railBesideFromDeg: degrees,
  fragileKeepM: metres,
  edgeNearM: metres,
  tallLowM: metres,
  guard: z.enum(['cage', 'line']),
  stairsFromDays: z.number().min(STEEL_USE_DAYS.min).max(STEEL_USE_DAYS.max),
  source: z.string().min(1).max(400),
});
