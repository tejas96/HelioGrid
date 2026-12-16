import type { EngineerList, SteelAwayNumbers } from '@heliogrid/domain';
import type { WalkCounted } from './steel-walks-view';
import type { PlaceFact } from './weather-view';

export type { PlaceFact } from './weather-view';

/**
 * What the Structure step shows round its own work (`T-M05-005`): the note of what changed while it was
 * away, and the engineer's list.
 */

export interface SteelFollowMoves {
  /** *Show*: the rows light on the 3D, and the note is seen. */
  readonly show: () => void;
  /** ×: the note is seen. */
  readonly seen: () => void;
}

export interface SteelFollowScreen {
  /** The note's rows by number; `null` with nothing to say, or while something else holds the step. */
  readonly note: SteelAwayNumbers | null;
  /** The rows the note names: the amber dot's number. */
  readonly count: number;
  readonly moves: SteelFollowMoves;
}

export interface EngineerPlace {
  /** The code's wind bands in km/h, its code and the edition of its table. */
  readonly codeWind: PlaceFact<{
    readonly kmh: readonly number[];
    readonly code: string;
    readonly version: string | null;
  }>;
  /** Cyclones within 100 km, the nearest first. */
  readonly cyclones: PlaceFact<{
    readonly count: number;
    readonly nearest: {
      readonly name: string | null;
      readonly km: number;
      readonly day: string;
    } | null;
  }>;
  /** How far the sea is; `far`: only that it is farther than `km`. */
  readonly sea: PlaceFact<{ readonly km: number; readonly far: boolean }>;
  readonly quake: PlaceFact<{ readonly zones: readonly string[]; readonly code: string }>;
  /** What a person said of a factory within 1 km; `null`: not said. */
  readonly factory: boolean | null;
}

export interface EngineerScreen {
  readonly list: EngineerList;
  readonly place: EngineerPlace;
  /** The zinc on the frames, µm; `null` where none is named. */
  readonly zincUm: number | null;
  /** A frame stands on weights: in an earthquake zone they can slide. */
  readonly weights: boolean;
  /** The most on one foot, and the most on a square metre, panels and steel, no wind counted. */
  readonly weight: {
    readonly footKg: number;
    readonly feet: number;
    readonly kgM2: number;
    /** Every panel's weight is on its sheet. */
    readonly panelKg: boolean;
  } | null;
  /** The maker answered for every row: without it the weight and the caps wait ("steel not made"). */
  readonly made: boolean;
  /** Each walkway's count by its number: its kilos, the legs that carry it and the kilos on each. */
  readonly walks: readonly WalkCounted[];
  /**
   * The weather route could not be reached: its facts read as coming, never as not known, and this asks
   * again. `null` while it answers or is asking.
   */
  readonly weatherRetry: (() => void) | null;
  readonly close: () => void;
}
