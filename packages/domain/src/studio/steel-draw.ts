/**
 * How the scene draws the steel (`T-M05-005`, §12): only what an eye can see. A bar 70 mm wide is drawn
 * true where it stands 6 px wide or more, as a plain box down to 1.5 px, and not at all below that;
 * the choice is made by table, four times a second. True shapes stop at a hard cap of triangles, the
 * nearest tables first. Its share of the frame budget is `STEEL_DRAW_COST` (`object-draw-plan.ts`).
 */
export const STEEL_DRAW = {
  /** The bar the rule measures, in metres. */
  barM: 0.07,
  /** True shape from this many CSS pixels wide; a plain box from the second; nothing below it. */
  trueFromPx: 6,
  boxFromPx: 1.5,
  /** True shapes of steel stop at this many triangles, the nearest tables first. */
  trueTriangles: 90_000,
  /** How often a second the looks are chosen again. */
  looksPerSecond: 4,
  /** The offer rises from this far under its place, in this long, once; with less motion it fades in. */
  riseM: 0.4,
  riseMs: 450,
  /** How much of a panel shows in this step, where the steel under it is the job. */
  panelGlass: 0.22,
} as const;
