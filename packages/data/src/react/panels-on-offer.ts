import type { EmptyPlace, PanelKind, RoofWay, RowDraft } from '@heliogrid/domain';
import type { RowInScene } from './row-hand-view';
import type { CardNow } from './use-panel-card';
import type { CutNow } from './use-panel-cut';

/** What the scene draws of the step, beside the design's own rows. */
export interface PanelsOnOffer {
  readonly card: CardNow | null;
  readonly kind: PanelKind | null;
  /** The roofs the card lays: their own rows step aside for the ones on offer. */
  readonly roofs: ReadonlySet<string>;
  /** The floor a person gets to, while something shows it. */
  readonly ways: readonly RoofWay[] | null;
  /** Where an empty place lies, and the panels its button would put there. */
  readonly place: EmptyPlace | null;
  readonly adds: readonly RowDraft[];
  readonly cut: CutNow | null;
  readonly hand: RowInScene | null;
}
