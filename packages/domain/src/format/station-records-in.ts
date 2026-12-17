import type { DistrictTable, StationRecords } from './district-table';
import records from './station-records-in.json';

/**
 * The all-time records of IMD's station in a district (`city.imd.gov.in/citywx/extreme`), read on
 * 15 December 2026: the wettest day and the lowest and highest air. DATA ONLY, in
 * `station-records-in.json`, and only where the list names the district's own station, so a district
 * cut from another never takes its station. The station's point is NOAA's (`isd-history`). IMD's May
 * page was missing for every station but Leh, so for every station but Leh the highest leaves May
 * out, and on the plains, where May is the hottest month, it can read low.
 */
export const IN_STATION_RECORDS: DistrictTable<StationRecords> = records;
