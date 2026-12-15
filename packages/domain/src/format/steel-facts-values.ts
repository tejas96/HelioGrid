import type { SteelMarketFacts } from './steel-facts';
import { STEEL_SECTIONS } from './steel-sections';
import { WALKWAY_RULES } from './walkway-rules';

/**
 * `T-M05-005` — the start values of the steel (§7.4, §7.6 of the Structure plan), each with the source
 * the plan names for it. A value marked *ours, confirm* is the product's own start: no public number
 * was found, and an installer and an engineer confirm it before the Structure step ships.
 */

/** Hot-dip zinc grade 8.8, the joints' usual bolt; aluminium clamps take SS-304 (MNRE). */
const HDG = 'hdg88';

/**
 * What another market starts from: the same numbers, with no code behind the sizes ("Start sizes:
 * HelioGrid's own, not a code"), no wind shield and no walkway rule ("Check your country's rule").
 */
export const STEEL_FACTS_DEFAULT: SteelMarketFacts = {
  sections: STEEL_SECTIONS,
  // MNRE 318/17/2024, clause 3, by the clearance from the roof (also in MSEDCL's tender); MNRE marks
  // it "for reference". Over 3 m the purlin stays the 2–3 m one; the braces are ours, confirm.
  bands: [
    { upToM: 1, leg: 'c70', rafter: 'c70', purlin: 'c60', brace: 'l40', plateMm: 5 },
    { upToM: 2, leg: 'c80', rafter: 'c70', purlin: 'c70', brace: 'l40', plateMm: 6 },
    { upToM: 3, leg: 'sq50', rafter: 'c80', purlin: 'c80', brace: 'l40', plateMm: 8 },
    { upToM: null, leg: 'sq60', rafter: 'box80x40', purlin: 'c80', brace: 'l50', plateMm: 10 },
  ],
  bandsSource: null,
  // MNRE: past 3 m a sag rod; UPNEDA's lists give 2.4 to 2.9 m.
  spanM: { low: 2.5, walkUnder: 3 },
  sagRodMm: 12,
  // Unirac, IronRidge: at most a third.
  endShare: { start: 0.2, most: 1 / 3 },
  // Jinko, LONGi manuals (the panel's own manual wins); 16 Nm is the one value Jinko, LONGi and K2 share.
  clamp: { share: 0.25, slackMm: 50, torqueNm: 16 },
  foot: {
    // MNRE names this footing; bonding grout on bare concrete.
    block: { sizeMm: [400, 400, 300], concrete: 'M20' },
    // Ours, confirm: the engineer sets the bars.
    tiedBars: { n: 4, dMm: 12, deepMm: 100 },
    // Ours, confirm.
    raisedAboveSoilMm: 150,
    // MNRE: anchors at least 100 mm long. A bare plate with no footing, and its width: ours, confirm.
    bolt: {
      plateMm: [150, 150, 5],
      tallPlateMm: [200, 200, 8],
      anchor: { d: 12, long: 100, n: 4, finish: HDG },
    },
    // SELCO, one source; Hilti asks 140 mm of concrete for 110 mm: confirm.
    slabDepthShare: 0.6,
    // The middle one is MNRE's; the other two ours, confirm.
    blocksMm: [
      [300, 300, 250],
      [400, 400, 300],
      [500, 500, 500],
    ],
    // Ours, confirm; the build order says it.
    cureDays: 7,
  },
  // Ours, confirm.
  slots: { legMm: [14, 30], cleatMm: [12, 25] },
  // MNRE for sizes, grade and finish. A cleat takes two bolts, a joint plate four. The leg to its
  // plate and the panel's own bolts' length: ours, confirm. The J-bolts of a block: M12 × 300 (MNRE).
  bolts: {
    leg_plate: { d: 12, long: 30, n: 2, finish: HDG },
    leg_rafter: { d: 12, long: 30, n: 2, finish: HDG },
    rafter_purlin: { d: 10, long: 30, n: 2, finish: HDG },
    brace: { d: 10, long: 25, n: 1, finish: HDG },
    clamp: { d: 8, long: 60, n: 1, finish: 'ss304' },
    panel_bolt: { d: 8, long: 25, n: 4, finish: 'ss304' },
    bar_join: { d: 10, long: 30, n: 4, finish: HDG },
    anchor: { d: 12, long: 300, n: 4, finish: HDG },
  },
  // Stainless bolts seize when tightened past their value, so the lubricated columns stand.
  torque: {
    source:
      'Fastenal: Torque Values for A2-70 or A4-70 Metric Stainless Steel Fasteners (Feb 2016), lubricated, K 0.16; Torque-Tension Relationship ISO 898-1 Property Class 8.8 (Jan 2016), lubricated, K 0.15',
    rows: [
      { d: 8, finish: 'ss304', nm: 15.8 },
      { d: 10, finish: 'ss304', nm: 31.3 },
      { d: 12, finish: 'ss304', nm: 54.6 },
      { d: 16, finish: 'ss304', nm: 135 },
      { d: 8, finish: HDG, nm: 19.1 },
      { d: 10, finish: HDG, nm: 37.8 },
      { d: 12, finish: HDG, nm: 66 },
      { d: 16, finish: HDG, nm: 164 },
    ],
  },
  // MNRE took ZAM in on 19 May 2026 (IS 18513), four news reports, the memo to be read: confirm.
  coat: 'hot_dip',
  // IS 4759 gives 460 g/m² (64 µm) for steel of 2 to 5 mm; NISE asks 80, SECI 120.
  zinc: { um: 80, choicesUm: [64, 80, 120] },
  // MNRE's list (IS 822); its size and a dye test: ours, confirm.
  weld: 'ER70S-6, all round',
  shield: false,
  // Ours, confirm; an engineer looks at each one.
  beamOverThing: 'box80x40',
  // MNRE 3.12 i; how many and how heavy only from the frame maker's table or the engineer.
  weights: { concrete: 'M25', airMm: { least: 70, most: 150 } },
  // APL Apollo, Tata; DeWalt, Bosch. No piece shorter than 0.50 m: ours, confirm.
  bar: { m: 6, sawMm: 3, pieceLeastM: 0.5 },
  // Steel 20 m: ours, confirm. Renusol 12 m, Unirac 12.2 m, K2 15 m.
  heatGap: { steelM: 20, aluminiumM: 12, gapMm: 30 },
  // MNRE 3.12 ii; K2, Schletter.
  sheetRail: { shortMm: 300, sheetLeastMm: 0.5, screws: 4 },
  // IS 12093: at most 1.6 to 2.0 m.
  sheetPurlinsM: 1.4,
  // Roofs fall 1 in 80 to 1 in 100: one source, confirm.
  fallIn: 100,
  // Panels' own number for a person; a foot is not a person.
  clearM: { person: 0.5, foot: 0.05 },
  // Ours, confirm: no public number was found.
  cleaningReachM: 2.4,
  // ISO 14122-2 for occasional use, and AS 1657; past 30 days a year and 2 hours a day, 0.80 m.
  walkway: { widthM: 0.6, busyWidthM: 0.8, busy: { days: 30, hours: 2 }, rule: null },
  // 1,800 kg a cubic metre: ours, confirm.
  soilKgM2Per10Cm: 180,
  rules: {
    rafterSpanM: 4.8, // ours, confirm
    rafterPastM: 0.12, // ours, confirm
    sagRodM: 3, // MNRE
    braceFromM: 0.9, // ours, confirm
    braceEvery: 3, // ours, confirm
    splitGapM: 0.13, // two end clamps
    hookM: 0.9, // ours, confirm
    railFootM: 1.2, // ours, confirm
    kneeM: 0.5, // ours, confirm
    sawRestMm: 20, // ours, confirm
    headRoomM: 2.1, // ISO 14122-2
    lowEdgeM: 0.6, // MNRE 318/17/2024, page 27 (3.12 iii h says 500 mm for one upright row: the larger stands)
  },
  // Ours, confirm.
  tieFromWindMs: 44,
};

/** India: MNRE's sizes, its wind shield on subsidy jobs (clause 3.7), IS 4912 and CEA 2023 for walkways. */
export const IN_STEEL_FACTS: SteelMarketFacts = {
  ...STEEL_FACTS_DEFAULT,
  bandsSource: 'MNRE 318/17/2024',
  shield: true,
  walkway: { ...STEEL_FACTS_DEFAULT.walkway, rule: WALKWAY_RULES.in },
};
