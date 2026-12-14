import type { PanelCardView, PanelsMoves } from '@heliogrid/data/react';
import type { MeasurementSystem, StudioView } from '@heliogrid/domain';
import type { StudioCanvasWords } from '@heliogrid/i18n';

/** What every page of the Panels step's card is drawn from (`T-M05-004`). */
export interface CardFacts {
  readonly card: PanelCardView;
  readonly moves: PanelsMoves;
  readonly words: StudioCanvasWords;
  readonly phone: boolean;
  readonly view: StudioView;
  readonly onView: (view: StudioView) => void;
  readonly units: MeasurementSystem;
}
