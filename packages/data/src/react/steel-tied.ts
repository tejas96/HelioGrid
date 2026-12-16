import type { SiteWeatherWire } from '@heliogrid/contracts';
import { kmhOf, type SteelTiedWhy } from '@heliogrid/domain';

/**
 * Whether block feet start tied into the slab (`T-M05-005`, §7.1): a cyclone passed within the
 * weather's reach of the site (100 km since 1980), or the code's wind of its district is this high. A
 * start from the facts, never a verdict: plain blocks stay one tap away. `null` where neither is known.
 */
export function steelTiedOf(
  weather: SiteWeatherWire | null,
  tieFromWindMs: number,
): SteelTiedWhy | null {
  const facts = weather?.facts ?? [];
  const storms = facts.find((fact) => fact.key === 'cyclones');
  if (storms?.key === 'cyclones' && (storms.value?.length ?? 0) > 0) return { kind: 'storms' };
  const wind = facts.find((fact) => fact.key === 'code_wind');
  if (wind?.key !== 'code_wind' || wind.value === null || !('bands' in wind.value)) return null;
  const speeds = wind.value.bands.flatMap((band) => band.ms);
  const ms = speeds.length === 0 ? 0 : Math.max(...speeds);
  return ms >= tieFromWindMs ? { kind: 'wind', kmh: kmhOf(ms) } : null;
}
