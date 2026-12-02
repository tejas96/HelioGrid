/**
 * The shade field as the screens hold it (`T-M05-002`, I4): the height map as what casts the 3D
 * view's shadows. The kernel makes it (`site-shade-field.ts`); the scene turns it into textures.
 */

/** One grid of the whole site, the sharpest cell the map has, each value in metres on the datum. */
export interface ShadeField {
  readonly west: number;
  readonly south: number;
  readonly stepM: number;
  readonly cols: number;
  readonly rows: number;
  /** What casts at each cell: the map's height; `lowM` where it has none or a drawn roof took it. */
  readonly casts: Float32Array;
  /** Where shade is caught at each cell: the map's height, else the lowest ground beside it. */
  readonly stands: Float32Array;
  /**
   * Where the drawn roofs' own shade is caught at each cell: where the map's is, but inside the
   * scan's building a drawn roof stands on, the ground that building stands on. The model stands a
   * drawn roof alone from that ground, so its shadow starts at its foot and lies on the picture
   * there — never cut off by the rest of its own building, which the model does not draw.
   */
  readonly feet: Float32Array;
  /** The lowest and the highest the map stands. */
  readonly lowM: number;
  readonly topM: number;
}

/**
 * The highest the field stands round each block of its cells, `blockCells` a side: what lets the
 * march pass a stretch that cannot shade.
 */
export interface ShadeHighest {
  readonly cols: number;
  readonly rows: number;
  readonly blockCells: number;
  readonly heights: Float32Array;
}
