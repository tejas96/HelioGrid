/**
 * What a walkway is built of and how close its supports stand (`T-M05-005`, §7.6): each a start a
 * person changes, its source in `source`.
 */
export interface WalkwayBuild {
  /** The grating spans at most this between two supports. */
  readonly gratingSpanM: number;
  /** A stringer spans at most this between two brackets or posts. */
  readonly stringerSpanM: number;
  /** A stock grating panel's length. */
  readonly gratingStockM: number;
  /** Kilos a square metre of each thing a walkway is made of. */
  readonly kgM2: {
    readonly frp: number;
    readonly aluminium: number;
    readonly gi: number;
    readonly rubber: number;
    readonly concrete: number;
  };
  /** The stringer's and the rail's sections, by key. */
  readonly stringer: string;
  readonly railPipe: string;
  /** Rail posts apart at most. */
  readonly postEveryM: number;
  /** Roof steps on tiles, and seam clamps, apart at most. */
  readonly stepEveryM: number;
  readonly seamClampEveryM: number;
  /** Treads take cleats past this slope, steps past this one, and a rail stands beside past this one, in degrees. */
  readonly cleatsFromDeg: number;
  readonly stepsFromDeg: number;
  readonly railBesideFromDeg: number;
  /** A walkway keeps this far from a fragile sheet or a skylight where it can. */
  readonly fragileKeepM: number;
  /** Closer to a roof edge than this, a fall is measured to the ground, where the rule names no distance. */
  readonly edgeNearM: number;
  /** A row whose low edge stands this high or higher is a tall frame. */
  readonly tallLowM: number;
  /** A ladder past the guard height takes a cage, or a fall-arrest line where the rule asks one (USA). */
  readonly guard: 'cage' | 'line';
  /** People who come this many days a year or more get stairs to start with. */
  readonly stairsFromDays: number;
  readonly source: string;
}
