import type { GroundPoint } from './ground';

/** The ground a lightning rod takes (`T-M05-004`, S35): its foot, and a hand's width round it. */
const ROD_HALF_M = 0.15;
/** How wide the rod itself is. */
const ROD_WIDE_M = 0.06;
/**
 * The shade model reads the roof in cells of a quarter metre, so a rod thinner than one would be missed:
 * it casts as a block as wide as its foot that stops as much of the sun as the rod does.
 */
export const ROD_OPACITY = ROD_WIDE_M / (2 * ROD_HALF_M);

export const rodRing = ({ east, north }: GroundPoint): readonly GroundPoint[] => [
  { east: east - ROD_HALF_M, north: north - ROD_HALF_M },
  { east: east + ROD_HALF_M, north: north - ROD_HALF_M },
  { east: east + ROD_HALF_M, north: north + ROD_HALF_M },
  { east: east - ROD_HALF_M, north: north + ROD_HALF_M },
];
