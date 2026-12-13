/**
 * The Panels step's part of the studio kernel (`T-M05-004`): where panels may stand, the fill, the way
 * to each panel, the sun of each, and the checker. The kernel's entry hands it on whole.
 */

export { emptySiteBlockers } from './panel-empty-site';
export {
  type FaultInput,
  type PanelFault,
  type PanelFaultWhy,
  panelFaultsOf,
} from './panel-faults';
export { holdOn, holdsFor, houseTurnOf, type KnownHold, lowOf } from './panel-holds';
export { PANEL_LIES, type PanelLie, type RowDraft } from './panel-lay';
export { rowModelOf } from './panel-model';
export {
  type OfferInput,
  type OfferWork,
  offerWorkOf,
  type PanelOffer,
  panelOfferOf,
  type RoofAsk,
  type RoofOffer,
} from './panel-offers';
export { type PickedPanel, worthsOf } from './panel-pick';
export {
  type NoPanels,
  type PanelRoom,
  panelRoomsOf,
  type RoofRooms,
  roofMountingOf,
} from './panel-room';
export type { BlockReason, RoomBlock, RoomInput } from './panel-room-blocks';
export { type RowSurface, rowSurfaceOf } from './panel-stand';
export {
  type PanelSun,
  type RowStanding,
  type RowSun,
  rowSunsOf,
  sunWithRows,
} from './panel-sun';
export { panelWayOf } from './panel-way';
export { winterGapOf } from './panel-winter-gap';
export {
  type DrawnForShade,
  type PanelDesign,
  type PanelLayout,
  type PlacedRowSun,
  panelLayoutOf,
  panelWorkOf,
  placedSunsOf,
} from './panel-work';
