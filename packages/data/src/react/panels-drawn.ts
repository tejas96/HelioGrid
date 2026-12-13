import type { PanelRow, PanelSize, RowModel } from '@heliogrid/domain';

/** What the scene draws of the Panels step (`panels-shown.ts` makes it). */

/** How a panel looks: placed, or still glass, offered and not yet placed. */
export type PanelLook = 'real' | 'offer';

export interface PanelRowShown {
  /** The row's id; a row still offered is named by its place in the layout. */
  readonly id: string;
  /** Its panel model, by id. */
  readonly kind: string;
  readonly look: PanelLook;
  readonly way: PanelRow['way'];
  readonly hold: PanelRow['hold'];
  readonly size: PanelSize;
  readonly model: RowModel;
}

/** What the scene draws of the Panels step. */
export interface PanelsDrawn {
  readonly rows: readonly PanelRowShown[];
}
