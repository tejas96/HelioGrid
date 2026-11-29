import type { Coordinate, EnergyDatabase } from '@heliogrid/domain';

/**
 * The port the market's energy source of record answers through (`F8-08`, `M06-10`): one point in,
 * what 1 kWp generates there each month at ZERO system loss out, with the database the answer
 * named. A proposal scales it by its size and applies its efficiency once (`T-M06-033`), so the
 * source is asked once per point and never once per proposal.
 *
 * The v1 adapter is PVGIS, a free public service with no account. It is asked with a fixed
 * timeout, and a source that does not answer in time REJECTS: the caller then fills from the
 * built-in estimate and labels it so (`F8-10`) — the step never waits on a third party.
 */
export interface EnergyAnswer {
  readonly database: EnergyDatabase;
  /** Twelve months, January first: kWh for 1 kWp at zero loss. */
  readonly yieldPerKwp: readonly number[];
}

/**
 * The sun's energy at a point for the studio's Sunlight (`T-M05-002g`): what 1 kWp makes in a year
 * at the best tilt facing the equator, at zero loss, with the far hills LEFT OUT — Sunlight counts
 * them itself, from the same service's horizon, so they are never taken twice — and how much of
 * the light on a level roof comes from the open sky rather than the sun's disc.
 */
export interface SunEnergyAnswer {
  readonly database: EnergyDatabase;
  readonly yearKwhPerKwp: number;
  /** 0 to 1: the sky's share of a level roof's light over the source's years. */
  readonly skyShare: number;
}

export interface EnergySourceOfRecord {
  /** Rejects when the source does not answer in time, refuses the point, or answers what cannot be read. */
  monthlyYield(point: Coordinate): Promise<EnergyAnswer>;
  /** `null` where the point has none to give (over the sea); rejects as `monthlyYield` does. */
  sunEnergyAt(point: Coordinate): Promise<SunEnergyAnswer | null>;
}

/** A `symbol` on purpose: a string DI token collides silently across modules. */
export const ENERGY_SOURCE_OF_RECORD = Symbol.for('heliogrid.EnergySourceOfRecord');
