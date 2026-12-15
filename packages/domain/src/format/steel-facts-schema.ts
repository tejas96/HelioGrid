import { z } from 'zod';
import {
  BOLT_FINISHES,
  BOLT_SIZES,
  STEEL_COATS,
  STEEL_JOINTS,
  STEEL_MATS,
  type SteelJoint,
} from './steel-facts';
import { STEEL_FACTS_DEFAULT as D } from './steel-facts-values';

/**
 * `pack.formats.steel` as a row stores it (`T-M05-005`). Each field a row may leave out reads the
 * code's value (`steel-facts-values.ts`), field by field, so a pack stored before the steel facts
 * opens with them all, and one stored before a later field opens with that one.
 */

/** A field a row may leave out: it reads the code's start. */
const orStart = <Schema extends z.ZodTypeAny, Start>(schema: Schema, start: Start) =>
  schema.optional().transform((value: z.output<Schema> | undefined) => value ?? start);

const metres = z.number().min(0).max(20);
const mm = z.number().min(0).max(5_000);
const count = z.number().int().min(0).max(100);
const share = z.number().min(0).max(1);
const mmBox = z.tuple([mm, mm, mm]);
const mmPair = z.tuple([mm, mm]);
const text = z.string().min(1).max(200);

const section = z.object({
  key: z.string().min(1).max(40),
  shape: z.string().regex(/^[a-z][a-z0-9_]{0,39}$/),
  h: mm,
  b: mm,
  t: mm,
  lip: mm.optional(),
  kgM: z.number().positive().max(200),
  mat: z.enum(STEEL_MATS),
  grade: text,
  source: text,
});

const band = z.object({
  upToM: metres.nullable(),
  leg: z.string(),
  rafter: z.string(),
  purlin: z.string(),
  brace: z.string(),
  plateMm: mm,
});

const bolt = z.object({
  d: z.union([
    z.literal(BOLT_SIZES[0]),
    z.literal(BOLT_SIZES[1]),
    z.literal(BOLT_SIZES[2]),
    z.literal(BOLT_SIZES[3]),
  ]),
  long: mm,
  n: count,
  finish: z.enum(BOLT_FINISHES),
});

/** A bolt for each joint: every joint names one. */
const boltsByJoint = z.object(
  Object.fromEntries(STEEL_JOINTS.map((joint) => [joint, bolt])) as Record<SteelJoint, typeof bolt>,
);

const walkwayRule = z.object({
  railFromM: metres.nullable(),
  railNearEdgeM: metres.nullable(),
  topRailM: z.object({ least: metres, most: metres.nullable() }),
  topRailHigh: z.object({ fallOverM: metres, leastM: metres }).nullable(),
  topRailKg: z.number().positive().max(1_000).nullable(),
  gapMostM: z.union([metres, z.literal('halfway')]).nullable(),
  toeLeastM: metres.nullable(),
  toeClearMostM: metres.nullable(),
  ladderGuardFromM: metres,
  edgeFallToGroundM: metres.nullable(),
  wayIn: z.object({ widthM: metres, rails: z.boolean(), source: text }).nullable(),
  source: text,
});

const rules = z.object({
  rafterSpanM: metres,
  rafterPastM: metres,
  sagRodM: metres,
  braceFromM: metres,
  braceEvery: count,
  splitGapM: metres,
  hookM: metres,
  railFootM: metres,
  kneeM: metres,
  sawRestMm: mm,
  headRoomM: metres,
  lowEdgeM: metres,
});

const foot = z.object({
  block: orStart(z.object({ sizeMm: mmBox, concrete: z.string() }), D.foot.block),
  tiedBars: orStart(z.object({ n: count, dMm: mm, deepMm: mm }), D.foot.tiedBars),
  raisedAboveSoilMm: orStart(mm, D.foot.raisedAboveSoilMm),
  bolt: orStart(z.object({ plateMm: mmBox, tallPlateMm: mmBox, anchor: bolt }), D.foot.bolt),
  slabDepthShare: orStart(share, D.foot.slabDepthShare),
  blocksMm: orStart(z.array(mmBox).min(1), D.foot.blocksMm),
  cureDays: orStart(count, D.foot.cureDays),
});

export const STEEL_FACTS_SCHEMA = z.object({
  sections: orStart(z.array(section).min(1), D.sections),
  bands: orStart(z.array(band).min(1), D.bands),
  bandsSource: orStart(text.nullable(), D.bandsSource),
  spanM: orStart(z.object({ low: metres, walkUnder: metres }), D.spanM),
  sagRodMm: orStart(mm, D.sagRodMm),
  endShare: orStart(z.object({ start: share, most: share }), D.endShare),
  clamp: orStart(
    z.object({ share, slackMm: mm, torqueNm: z.number().positive().max(400) }),
    D.clamp,
  ),
  foot: orStart(foot, D.foot),
  slots: orStart(z.object({ legMm: mmPair, cleatMm: mmPair }), D.slots),
  bolts: orStart(boltsByJoint, D.bolts),
  torque: orStart(
    z.object({
      source: text,
      rows: z.array(
        z.object({
          d: bolt.shape.d,
          finish: z.enum(BOLT_FINISHES),
          nm: z.number().positive().max(2_000),
        }),
      ),
    }),
    D.torque,
  ),
  coat: orStart(z.enum(STEEL_COATS), D.coat),
  zinc: orStart(z.object({ um: mm, choicesUm: z.array(mm).min(1) }), D.zinc),
  weld: orStart(text, D.weld),
  shield: orStart(z.boolean(), D.shield),
  beamOverThing: orStart(z.string(), D.beamOverThing),
  weights: orStart(
    z.object({ concrete: z.string(), airMm: z.object({ least: mm, most: mm }) }),
    D.weights,
  ),
  bar: orStart(z.object({ m: metres, sawMm: mm, pieceLeastM: metres }), D.bar),
  heatGap: orStart(
    z.object({ steelM: z.number().positive().max(200), aluminiumM: metres, gapMm: mm }),
    D.heatGap,
  ),
  sheetRail: orStart(z.object({ shortMm: mm, sheetLeastMm: mm, screws: count }), D.sheetRail),
  sheetPurlinsM: orStart(metres, D.sheetPurlinsM),
  fallIn: orStart(z.number().int().min(1).max(10_000), D.fallIn),
  clearM: orStart(z.object({ person: metres, foot: metres }), D.clearM),
  cleaningReachM: orStart(metres, D.cleaningReachM),
  walkway: orStart(
    z.object({
      widthM: metres,
      busyWidthM: metres,
      busy: z.object({ days: z.number().min(0).max(366), hours: z.number().min(0).max(24) }),
      rule: walkwayRule.nullable(),
    }),
    D.walkway,
  ),
  soilKgM2Per10Cm: orStart(z.number().min(0).max(2_000), D.soilKgM2Per10Cm),
  rules: orStart(rules, D.rules),
  tieFromWindMs: orStart(z.number().positive().max(200), D.tieFromWindMs),
});
