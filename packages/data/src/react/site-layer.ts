import type { HeightGrid, RoofScene, ShadeField, ShadeHighest } from '@heliogrid/domain';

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

export type GroundOutline = readonly { readonly east: number; readonly north: number }[];

/** The drawn roofs the map is cut under: their outlines and the model's levels, in the design's order. */
export interface DrawnCuts {
  readonly roofs: readonly { readonly corners: GroundOutline }[];
  readonly levels: RoofScene['levels'];
  /** Where the things cut the scan's shade: a found thing turned to cast none (`T-M05-003`). */
  readonly extra?: readonly ObjectShadeCut[];
}

/** A footprint where the scan's shade is cut, to a top (domain's `RoofCut`). */
export interface ObjectShadeCut {
  readonly outline: GroundOutline;
  readonly topM: number;
}

/**
 * The site's shade as the 3D scene draws it (`T-M05-002`, part g, I4): the height map itself as
 * what casts, with how the scene's shader marches and lights it, in metres and radians.
 */
export interface SceneShadeField {
  readonly field: ShadeField;
  /** The highest the field stands round each block of its cells: the march passes a stretch by it. */
  readonly highest: ShadeHighest;
  /** A spot's own cell is never its shade: the march starts this far out. */
  readonly startM: number;
  /** The march reads the field this far on each time. */
  readonly strideM: number;
  /** It reads the field this many times in one stretch, and passes a stretch nothing in can shade. */
  readonly stretchReads: number;
  /** How far out the march looks. */
  readonly reachM: number;
  /** Shade on the picture is caught this far over the map. */
  readonly overM: number;
  /** Half the sun's width in the sky. */
  readonly sunHalfRad: number;
}
