import { IN_MARKET, type MarketCode } from '../market/code';
import type { DistrictTable, QuakeZoneShare, StationRecords, WindBand } from './district-table';
import { IN_QUAKE_ZONES } from './quake-zones-in';
import { IN_STATION_RECORDS } from './station-records-in';
import { IN_WIND_BANDS } from './wind-bands-in';

/** The code facts a market's pack holds by district, and the codes they come from. */
export interface CodeFactTables {
  readonly windBands: DistrictTable<readonly WindBand[]>;
  readonly windCode: string;
  /** The return period of the code's wind, in years. */
  readonly windYears: number;
  readonly quakeZones: DistrictTable<readonly QuakeZoneShare[]>;
  readonly quakeCode: string;
  readonly stationRecords: DistrictTable<StationRecords>;
  readonly recordsSource: string;
}

const IN_CODE_FACTS: CodeFactTables = {
  windBands: IN_WIND_BANDS,
  windCode: 'IS 875 Part 3',
  windYears: 50,
  quakeZones: IN_QUAKE_ZONES,
  // The 2025 code (zone VI) was withdrawn on 3 March 2026, so the 2016 code stands.
  quakeCode: 'IS 1893 (Part 1): 2016',
  stationRecords: IN_STATION_RECORDS,
  recordsSource: 'IMD',
};

/**
 * The code facts of a market, or `null` for one whose pack holds none yet: its code's wind, worst
 * hour of rain and earthquake zone are then not known, and never borrowed from another market.
 */
export function codeFactTablesOf(market: MarketCode): CodeFactTables | null {
  return market === IN_MARKET ? IN_CODE_FACTS : null;
}
