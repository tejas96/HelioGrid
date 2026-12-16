import type { WalksScreen } from '@heliogrid/data/react';
import type { MeasurementSystem } from '@heliogrid/domain';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import type { Ref } from 'react';

/** What every walkway sheet and bar at the foot reads (`T-M05-005`, §7.6). */
export interface WalksFacts {
  readonly walks: WalksScreen;
  readonly words: StudioCanvasWords;
  readonly phone: boolean;
  readonly units: MeasurementSystem;
  readonly footRef: Ref<HTMLElement> | null;
  readonly undo: () => void;
  readonly canUndo: boolean;
}
