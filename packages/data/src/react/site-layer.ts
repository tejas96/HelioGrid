import type { HeightGrid } from '@heliogrid/domain';

/** A box of ground, in metres east and north of the pin. */
export interface GroundSpan {
  readonly west: number;
  readonly south: number;
  readonly east: number;
  readonly north: number;
}

/**
 * One grid the height view draws (`T-M05-002`, part g): an area's sharp grid round its roofs, or
 * its metre grid round that out to the data's edge, which leaves out what the sharp one covers.
 */
export interface HeightLayer {
  readonly grid: HeightGrid;
  /** The ground the grid covers. */
  readonly span: GroundSpan;
  /** Fades to nothing at its own edge; a sharp grid with its metre grid round it meets it instead. */
  readonly fadeEdge: boolean;
  /** Ground this layer leaves to another; `null` when it draws all of its grid. */
  readonly skip: GroundSpan | null;
}

/**
 * One grid of the site as the 3D view's shadows read it (I4): the map itself, which the drawn
 * roofs cut; the map made clean, which casts and catches, with the cells that stand as a building's
 * blocks; and the ground this grid leaves to a sharper one.
 */
export interface ShadeLayer {
  readonly grid: HeightGrid;
  readonly clean: HeightGrid;
  /** 1 for a cell of `grid` a building's level holds, else 0. */
  readonly built: Uint8Array;
  /** The ground the site stands on, a coarse grid in the map's own frame. */
  readonly ground: HeightGrid;
  readonly skip: GroundSpan | null;
}
