import type { SteelTap, SteelTapRefusal } from '@heliogrid/domain';

/**
 * Taps on the 3D while a kind runs (`R09`, `R12`, `R13`, `R15`, `E32`): what is marked, how many of it
 * the roofs now keep, whether the first of a line waits for its second, and why a tap was refused.
 */
export interface SteelTapView {
  readonly tap: SteelTap;
  /** What the roofs tapped keep of it now: drains, lines, or 1 for a fact a single tap sets. */
  readonly marked: number;
  readonly waits: boolean;
  /** The next tap pairs with the last: a beam's or a rib's neighbour, a line's end. */
  readonly second: boolean;
  /** Why the last tap kept nothing, until the next one; `null` where it was kept. */
  readonly refused: SteelTapRefusal | null;
}
