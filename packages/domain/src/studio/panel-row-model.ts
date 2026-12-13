import type { Way } from './panel-rows';
import type { ModelPoint } from './roof-scene';

/** A row as the 3D model draws it: `rowModelOf` stands it on its roof (`panel-model.ts`). */

/** One panel: its place in its row, the side of a tent it lies on, and the middle of its glass. */
export interface PanelModel {
  readonly cell: number;
  readonly side: number;
  readonly at: ModelPoint;
}

/** An upright leg: where it stands, its foot on the roof and its head under the panels. */
export interface PanelLeg {
  readonly east: number;
  readonly north: number;
  readonly footM: number;
  readonly headM: number;
}

/** A beam under the panels, from the first leg of a line to its last. */
export interface PanelBeam {
  readonly from: ModelPoint;
  readonly to: ModelPoint;
}

export interface RowModel {
  /** Each side's ways: along the row, up the tilt, and square out of the glass. */
  readonly sides: readonly { readonly along: Way; readonly up: Way; readonly normal: Way }[];
  readonly panels: readonly PanelModel[];
  readonly legs: readonly PanelLeg[];
  readonly beams: readonly PanelBeam[];
}
