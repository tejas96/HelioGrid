import type { EngineerList, SteelAwayNumbers } from '@heliogrid/domain';
import type { WeatherSaid } from './weather-view';

/**
 * What the Structure step shows round its own work (`T-M05-005`): the note of what changed while it was
 * away (`E34`), and the engineer's list (`E25`).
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

/** A fact of the place and where it was read; `null` value: not known. */
export interface PlaceFact<Value> {
  readonly value: Value | null;
  readonly said: WeatherSaid | null;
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
  readonly close: () => void;
}
