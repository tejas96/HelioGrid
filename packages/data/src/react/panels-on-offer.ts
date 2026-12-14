import type { PanelKind } from '@heliogrid/domain';
import type { RowInScene } from './row-hand-view';
import type { CardNow } from './use-panel-card';
import type { CutNow } from './use-panel-cut';
import type { usePanelWays } from './use-panel-ways';

/** What the scene draws of the step, beside the design's own rows. */
export interface PanelsOnOffer {
  readonly card: CardNow | null;
  readonly kind: PanelKind | null;
  /** The roofs the card lays: their own rows step aside for the ones on offer. */
  readonly roofs: ReadonlySet<string>;
  readonly ways: ReturnType<typeof usePanelWays>;
  readonly cut: CutNow | null;
  readonly hand: RowInScene | null;
}
