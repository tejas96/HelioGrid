import type { Coordinate } from '@heliogrid/domain';

/**
 * PVGIS, the EU Joint Research Centre's free public service with no key (`07-integrations.md` §1),
 * as every adapter that asks it asks: one version of the service, one timeout, no retry, and one
 * reading of its refusal for a point over the sea. The far horizon (studio) and the sun's energy
 * (proposals' energy source) both call it here, so the two never drift apart.
 */
const SERVICE = 'https://re.jrc.ec.europa.eu/api/v5_3';
/** PVGIS answers in about a second; a person is waiting, so past this nothing waits on it. */
const ANSWER_TIMEOUT_MS = 6_000;
const BAD_REQUEST = 400;
/** Four decimals of a degree, about 10 m: finer than PVGIS's weather cells and its 90 m terrain. */
const DEGREE_DIGITS = 4;

/** The point every PVGIS question names, and the JSON it asks the answer in. */
export const pvgisPoint = (point: Coordinate) => ({
  lat: point.latitude.toFixed(DEGREE_DIGITS),
  lon: point.longitude.toFixed(DEGREE_DIGITS),
  outputformat: 'json',
});

/**
 * One PVGIS tool's answer as JSON (`PVcalc`, `MRcalc`, `printhorizon`); `null` for a point it
 * refuses as over the sea, where it holds no data. Any other refusal, or no answer in time, rejects.
 */
export async function askPvgis(
  tool: string,
  query: Readonly<Record<string, string>>,
): Promise<unknown | null> {
  const url = `${SERVICE}/${tool}?${new URLSearchParams(query).toString()}`;
  // biome-ignore lint/style/noRestrictedGlobals: an outbound call to PVGIS, not our wire; no typed client exists for it
  const response = await fetch(url, { signal: AbortSignal.timeout(ANSWER_TIMEOUT_MS) });
  if (response.status === BAD_REQUEST) {
    const body = (await response.json().catch(() => ({}))) as { message?: string };
    if (body.message?.toLowerCase().includes('sea') === true) return null;
  }
  if (!response.ok) throw new Error(`PVGIS ${tool} answered ${response.status}`);
  return response.json();
}
