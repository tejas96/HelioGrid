import type { SteelCardNote } from '@heliogrid/domain';
import type { SteelAnswer } from '@heliogrid/domain/studio-kernel';
import type { WalkCounted } from './steel-walks-view';

/** The design's own steel as the step's lists read it. */
export interface SteelOwnSaid {
  readonly answer: SteelAnswer | null;
  readonly notes: readonly SteelCardNote[];
  /** Each walkway's count, by its number. */
  readonly walks: readonly WalkCounted[];
  /** The kilos raised walkways put on their carrying legs' feet, by the leg's bar. */
  readonly loads: ReadonlyMap<number, number>;
}
