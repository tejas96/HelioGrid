import type {
  GroundPoint,
  ModelPoint,
  PanelRow,
  PanelSize,
  RowModel,
  WalkedStrip,
} from '@heliogrid/domain';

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
  /** The places of its panels that no longer fit. */
  readonly cut: ReadonlySet<number>;
}

/** What the scene draws of the Panels step. */
export interface PanelsDrawn {
  readonly rows: readonly PanelRowShown[];
  /** The roofs a layout is being worked out for: a soft light goes over them. */
  readonly placing: readonly ScenePlate[];
  /** The floor a person gets to, each roof's at its own height. */
  readonly walked: readonly { readonly strip: WalkedStrip; readonly upM: number }[];
  /** Where people come up, as a person showed it. */
  readonly waysUp: readonly { readonly at: GroundPoint; readonly upM: number }[];
}

/** A flat piece of a roof's top, or one side of a sloped one. */
export interface ScenePlate {
  readonly corners: readonly ModelPoint[];
}
