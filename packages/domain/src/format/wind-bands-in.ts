import type { DistrictTable, WindBand } from './district-table';
import bands from './wind-bands-in.json';

/**
 * India's code wind by district (IS 875 Part 3: 2015). DATA ONLY, in `wind-bands-in.json`: the wind
 * columns of BMTPC's Vulnerability Atlas district tables (2018, the 2011 census's districts), read on
 * 16 December 2026, each band with the share of the district it covers. A district made after 2011
 * takes the row of the district it was cut from (Nubra, Sham and Changthang: Leh); the file's `cutFrom`
 * names every such parent. A district with no row here is one whose BMTPC table contradicts itself
 * (Gajapati, Nadia, Paschim and Purba Bardhaman): it says it is not known, and no value is guessed.
 * The keys are the names of `areas-in.json`.
 */
export const IN_WIND_BANDS: DistrictTable<readonly WindBand[]> = bands;
