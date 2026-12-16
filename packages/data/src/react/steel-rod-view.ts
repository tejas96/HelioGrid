import type { SteelLengthView } from './steel-sizes-view';

/**
 * A lightning rod open at the foot: its height, how far it stands from the row, and its number among
 * the design's rods (`null`: the only one), so the pill says which it changes.
 */
export interface SteelRodActs {
  readonly kind: 'rod';
  readonly id: string;
  readonly height: SteelLengthView;
  readonly fromRowM: number | null;
  readonly n: number | null;
  /** Which ways an arrow still moves it: none past its roof's edge, where the arrow stands off. */
  readonly free: Readonly<Record<'north' | 'south' | 'east' | 'west', boolean>>;
}
