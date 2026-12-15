import type { DistrictTable, WindBand } from './district-table';
import bands from './wind-bands-in.json';

/**
 * India's code wind by district (IS 875 Part 3: 2015). DATA ONLY, in `wind-bands-in.json`: the wind
 * columns of BMTPC's Vulnerability Atlas district tables (2018, the 2011 census's districts), read on
 * 16 December 2026, each band with the share of the district it covers. A district made after 2011
 * takes the row of the district it was cut from (Nubra, Sham and Changthang: Leh); one cut from two or
 * more takes the plain mean of their shares, not weighed by the land each gave (Annamayya: YSR Kadapa
 * and Chittoor). The file's `cutFrom` names every such parent.
 *
 * The rule for a row: a district whose printed shares total 98 to 102 % stays as BMTPC printed it
 * (Khordha's total 101.6 %); one outside that contradicts itself and has no row (Gajapati, Nadia,
 * Paschim and Purba Bardhaman), so it says it is not known and no value is guessed. Every row here
 * totals 99.9 to 101.6 %. The keys are the names of `areas-in.json`.
 */
export const IN_WIND_BANDS: DistrictTable<readonly WindBand[]> = bands;
