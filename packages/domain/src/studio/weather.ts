/*
 * The reach of each weather fact round a site's pin (`T-M05-005`, the Structure step's weather):
 * what counts as "near here". One home for the server that picks the facts and the view that names
 * the distance.
 */

/** A station's records count up to this far from the pin: farther, its weather is another place's. */
export const WEATHER_STATION_REACH_KM = 60;
/** Cyclones that passed within this of the pin are named. */
export const WEATHER_CYCLONE_REACH_KM = 100;
/** The first year cyclones are named from: the satellite years, when every basin's tracks are whole. */
export const WEATHER_CYCLONES_SINCE_YEAR = 1980;
/** A storm counts from cyclone strength, in knots: a "cyclonic storm" in IMD's words. */
export const WEATHER_CYCLONE_KT = 34;
/** Past quakes count up to this far from the pin. */
export const WEATHER_QUAKE_REACH_KM = 300;
/** The sea is looked for this far; past it, only that it is farther. */
export const WEATHER_SEA_REACH_KM = 600;
/** Snow is not looked for where the air never fell under this, °C. */
export const WEATHER_NO_SNOW_ABOVE_C = 2;

/**
 * Past these a station's reading is a broken row, never a record: the strongest gust ever measured
 * (113 m/s, Barrow Island 1996), the hottest air (57 °C), the wettest day (1.8 m, Réunion 1952) and
 * the deepest snow (11.8 m, Japan 1927), each rounded up.
 */
export const WEATHER_MOST_GUST_MS = 113;
export const WEATHER_MOST_AIR_C = 60;
export const WEATHER_MOST_RAIN_DAY_MM = 2_000;
export const WEATHER_MOST_SNOW_CM = 1_500;
