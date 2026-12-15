import {
  BOLT_FINISHES,
  BOLT_SIZES,
  isPartId,
  isSteelFrameId,
  isWalkId,
  PERGOLA_RAINS,
  STEEL_ABOVE_SOIL_MM,
  STEEL_ANCHOR_GAP_MM,
  STEEL_BALLAST_COUNT,
  STEEL_BALLAST_KG,
  STEEL_BAR_M,
  STEEL_BOLT_COUNT,
  STEEL_BOLT_LONG_MM,
  STEEL_BOLT_TORQUE_NM,
  STEEL_CABLE_MOST_DEG,
  STEEL_CLAMP_SHARE,
  STEEL_COATS,
  STEEL_END_M,
  STEEL_END_SHARE,
  STEEL_FOOT_ANCHOR_MM,
  STEEL_FOOT_SIZE_MM,
  STEEL_FRAME_PARTS,
  STEEL_GRADE_MAX,
  STEEL_HOLDS,
  STEEL_IN_ROOF_EDGE_MM,
  STEEL_IN_ROOF_JOIN_MM,
  STEEL_IN_ROOF_LEAST_DEG,
  STEEL_IN_ROOF_LOW_MM,
  STEEL_IN_ROOF_PANEL_MM,
  STEEL_JOINTS,
  STEEL_KG_M,
  STEEL_KG_M2,
  STEEL_LIMIT_M,
  STEEL_LIMIT_TILT_DEG,
  STEEL_LIMIT_WIND_MS,
  STEEL_LIP_MM,
  STEEL_MAKER_PART_COUNT,
  STEEL_MAKER_PARTS_MAX,
  STEEL_MATS,
  STEEL_NAME_MAX,
  STEEL_PERGOLA_OVERHANG_M,
  STEEL_PERGOLA_SPAN_M,
  STEEL_PLATE_SIDE_MM,
  STEEL_PLATE_THICK_MM,
  STEEL_RAIL_EVERY_M,
  STEEL_RAILLESS_HEIGHT_MM,
  STEEL_RAILLESS_RIB_MOST_MM,
  STEEL_RAILLESS_SCREWS,
  STEEL_RAILLESS_SHEET_LEAST_MM,
  STEEL_RULE,
  STEEL_RUN_M,
  STEEL_SAW_MM,
  STEEL_SEAM_NM,
  STEEL_SIDE_MM,
  STEEL_SLOT_LONG_MM,
  STEEL_SLOT_WIDE_MM,
  STEEL_SOURCE_MAX,
  STEEL_SPAN_M,
  STEEL_THICK_MM,
  STEEL_TIE_BAR_MM,
  STEEL_TIE_BARS,
  STEEL_TIE_DEEP_MM,
  STEEL_ZINC_UM,
  type SteelJoint,
  type SteelRange,
  VALUE_SETTERS,
} from '@heliogrid/domain';
import { z } from 'zod';
import { uuidSchema } from '../common';
import { setMetres, storedName, valueSource } from './roof';

/**
 * A frame of a design's steel on the wire (domain's `SteelFrame`, `T-M05-005`), and the values the
 * rest of the steel shares with it. Every reader takes the steel one release before any studio
 * writes it (`CLAUDE.md` §8). As in the panels (`panels.ts`), a key this release does not know is
 * kept and sent back (`.passthrough()`), and the shared values stay strict.
 */

/** A number within a range domain names. */
export const within = (range: SteelRange) => z.number().min(range.min).max(range.max);
export const setNumber = (range: SteelRange) =>
  z.object({ value: within(range), ...valueSource }).strict();
const setShare = (range: SteelRange) => z.object({ share: within(range), ...valueSource }).strict();
export const setRange = (range: SteelRange) => setMetres(range.min, range.max);
export const steelName = z.string().min(1).max(STEEL_NAME_MAX);

/** The ids the design gives its steel, each checked by its owner (`steel-ids.ts`). */
export const steelFrameId = z.string().refine(isSteelFrameId, 'A frame id is f1 to f99.');
export const partId = z.string().refine(isPartId, 'A part id is a to zz.');
export const walkId = z.string().refine(isWalkId, 'A walkway id is w1 to w99.');

/** A whole number a range takes. */
export const wholeWithin = (range: SteelRange) => within(range).int();

export const steelSizeSchema = z
  .object({
    shape: storedName,
    h: within(STEEL_SIDE_MM),
    b: within(STEEL_SIDE_MM),
    t: within(STEEL_THICK_MM),
    lip: within(STEEL_LIP_MM).optional(),
    kgM: within(STEEL_KG_M),
    mat: z.enum(STEEL_MATS),
    grade: z.string().min(1).max(STEEL_GRADE_MAX),
    setBy: z.enum(VALUE_SETTERS),
  })
  .passthrough();

export const steelBoltSchema = z
  .object({
    d: z.union([
      z.literal(BOLT_SIZES[0]),
      z.literal(BOLT_SIZES[1]),
      z.literal(BOLT_SIZES[2]),
      z.literal(BOLT_SIZES[3]),
    ]),
    long: within(STEEL_BOLT_LONG_MM),
    n: wholeWithin(STEEL_BOLT_COUNT),
    finish: z.enum(BOLT_FINISHES),
    torqueNm: within(STEEL_BOLT_TORQUE_NM).nullable(),
  })
  .passthrough();

const footSide = within(STEEL_FOOT_SIZE_MM);
const plateSide = within(STEEL_PLATE_SIDE_MM);

export const steelFootSchema = z
  .object({
    kind: storedName,
    sizeMm: z.tuple([footSide, footSide, footSide]),
    anchorMm: within(STEEL_FOOT_ANCHOR_MM),
    plateMm: z.tuple([plateSide, plateSide, within(STEEL_PLATE_THICK_MM)]),
    bars: z
      .object({
        n: wholeWithin(STEEL_TIE_BARS),
        dMm: within(STEEL_TIE_BAR_MM),
        deepMm: within(STEEL_TIE_DEEP_MM),
      })
      .passthrough()
      .optional(),
    aboveSoilMm: within(STEEL_ABOVE_SOIL_MM).optional(),
  })
  .passthrough();

/** A maker's table: at most one part is the one counted per anchor. */
export const makerPartsSchema = z
  .array(
    z
      .object({
        name: steelName,
        per: storedName,
        n: within(STEEL_MAKER_PART_COUNT),
        anchor: z.literal(true).optional(),
      })
      .passthrough(),
  )
  .max(STEEL_MAKER_PARTS_MAX)
  .refine((parts) => parts.filter(({ anchor }) => anchor === true).length <= 1, {
    message: 'One part of a maker’s table is the anchor at most.',
  });

const limitM = within(STEEL_LIMIT_M).optional();
const limitsSchema = z
  .object({
    source: z.string().min(1).max(STEEL_SOURCE_MAX),
    windMs: within(STEEL_LIMIT_WIND_MS).nullable(),
    lowM: limitM,
    spanM: limitM,
    panelLongM: limitM,
    tiltDeg: within(STEEL_LIMIT_TILT_DEG).optional(),
    houseM: limitM,
    ground: z.string().min(1).max(STEEL_GRADE_MAX).optional(),
    edgeStrip: z.boolean().optional(),
  })
  .passthrough();

const screws = wholeWithin(STEEL_RAILLESS_SCREWS);
const kitPanel = within(STEEL_IN_ROOF_PANEL_MM);
const rule = within(STEEL_RULE);
/** A slotted hole: its width and its length. */
const slot = z.tuple([within(STEEL_SLOT_WIDE_MM), within(STEEL_SLOT_LONG_MM)]);

/** Each of these, by its key: every one is named. */
const each = <Key extends string, Item extends z.ZodTypeAny>(keys: readonly Key[], item: Item) =>
  z.object(Object.fromEntries(keys.map((key) => [key, item])) as Record<Key, Item>).passthrough();

export const steelFrameSchema = z
  .object({
    id: steelFrameId,
    ready: storedName,
    railless: z
      .object({
        heightMm: setNumber(STEEL_RAILLESS_HEIGHT_MM),
        screws: z.object({ rib: screws, crown: screws, seam: screws }).passthrough(),
        ribMostMm: setNumber(STEEL_RAILLESS_RIB_MOST_MM),
        sheetLeastMm: setNumber(STEEL_RAILLESS_SHEET_LEAST_MM),
        seamNm: setNumber(STEEL_SEAM_NM).nullable(),
        parts: makerPartsSchema,
      })
      .passthrough()
      .optional(),
    cable: z
      .object({
        maker: steelName,
        mostDeg: setNumber(STEEL_CABLE_MOST_DEG),
        kgM2: setNumber(STEEL_KG_M2),
        anchorGapMm: setNumber(STEEL_ANCHOR_GAP_MM),
        parts: makerPartsSchema,
      })
      .passthrough()
      .optional(),
    inRoof: z
      .object({
        maker: steelName,
        leastDeg: setNumber(STEEL_IN_ROOF_LEAST_DEG),
        edgeMm: setNumber(STEEL_IN_ROOF_EDGE_MM),
        joinMm: setNumber(STEEL_IN_ROOF_JOIN_MM),
        panelMm: z
          .object({ long: z.tuple([kitPanel, kitPanel]), short: z.tuple([kitPanel, kitPanel]) })
          .passthrough(),
        lowMm: setNumber(STEEL_IN_ROOF_LOW_MM),
        parts: makerPartsSchema,
      })
      .passthrough()
      .optional(),
    pergola: z
      .object({
        spanM: setRange(STEEL_PERGOLA_SPAN_M),
        overhangM: setRange(STEEL_PERGOLA_OVERHANG_M),
        rain: z.enum(PERGOLA_RAINS),
        beams: steelSizeSchema.nullable(),
      })
      .passthrough()
      .optional(),
    own: uuidSchema.optional(),
    name: steelName.optional(),
    limits: limitsSchema,
    hold: z.enum(STEEL_HOLDS),
    parts: each(STEEL_FRAME_PARTS, steelSizeSchema.nullable()),
    spanM: setRange(STEEL_SPAN_M),
    endShare: setShare(STEEL_END_SHARE),
    endM: setRange(STEEL_END_M).optional(),
    purlins: z.union([z.literal(2), z.literal(3), z.literal(4)]),
    clampShare: setShare(STEEL_CLAMP_SHARE),
    shield: z.boolean(),
    foot: steelFootSchema,
    ballast: z
      .object({ kgEach: setNumber(STEEL_BALLAST_KG), count: wholeWithin(STEEL_BALLAST_COUNT) })
      .passthrough()
      .nullable(),
    rail: z
      .object({
        everyM: setRange(STEEL_RAIL_EVERY_M),
        edgeM: setRange(STEEL_RAIL_EVERY_M).nullable(),
      })
      .passthrough()
      .nullable(),
    slots: z.object({ legMm: slot, cleatMm: slot }).passthrough(),
    bolts: each<SteelJoint, typeof steelBoltSchema>(STEEL_JOINTS, steelBoltSchema),
    rules: z
      .object({
        rafterSpanM: rule,
        rafterPastM: rule,
        sagRodM: rule,
        braceFromM: rule,
        braceEvery: rule,
        splitGapM: rule,
        hookM: rule,
        railFootM: rule,
        kneeM: rule,
        sawRestMm: rule,
        headRoomM: rule,
        lowEdgeM: rule,
      })
      .passthrough(),
    coat: z.enum(STEEL_COATS),
    zincUm: within(STEEL_ZINC_UM).nullable(),
    barM: setRange(STEEL_BAR_M),
    sawMm: within(STEEL_SAW_MM),
    runM: setRange(STEEL_RUN_M),
  })
  .passthrough();
