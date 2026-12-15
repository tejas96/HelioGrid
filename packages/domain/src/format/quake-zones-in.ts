import type { DistrictTable, QuakeZoneShare } from './district-table';
import zones from './quake-zones-in.json';

/**
 * India's earthquake zones by district (IS 1893 Part 1: 2016, zones II to V). DATA ONLY, in
 * `quake-zones-in.json`: the zone columns of the same BMTPC district tables as `wind-bands-in.json`,
 * under the same rules: one row per district read, a later district takes its parent's row, and a
 * district with no row is not known.
 */
export const IN_QUAKE_ZONES: DistrictTable<readonly QuakeZoneShare[]> = zones;
