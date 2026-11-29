import { afterEach, describe, expect, it, vi } from 'vitest';
import { PvgisEnergySource } from '../../src/modules/proposals/internal/energy-source.pvgis';
import { answering, asked, sangli, status } from '../studio/source-support';

/**
 * The sun's energy for the studio's Sunlight (`T-M05-002g`), on PVGIS answers made in the test:
 * the year of 1 kWp asked with the far hills LEFT OUT (Sunlight counts them, so they are never
 * taken twice), the sky's share weighed by each month's light, "over the sea" as none, and every
 * other failure a rejection.
 */

const YEAR = '/api/v5_3/PVcalc';
const MONTHS = '/api/v5_3/MRcalc';
const BAD_REQUEST = 400;
const SEA = { message: 'Location over the sea. Please, select another location' };
const SANGLI_YEAR_KWH = 1754.46;

const yearBody = (database = 'PVGIS-ERA5') => ({
  inputs: { meteo_data: { radiation_db: database } },
  outputs: { totals: { fixed: { E_y: SANGLI_YEAR_KWH } } },
});

/** A bright month with little sky and a dull one with much: their plain mean is 0.5, weighed 0.28. */
const BRIGHT = { light: 200, sky: 0.2 };
const DULL = { light: 50, sky: 0.8 };
const monthsBody = {
  outputs: {
    monthly: [
      { year: 2005, month: 1, 'H(h)_m': BRIGHT.light, Kd: BRIGHT.sky },
      { year: 2005, month: 7, 'H(h)_m': DULL.light, Kd: DULL.sky },
    ],
  },
};
const WEIGHED_SKY =
  (BRIGHT.light * BRIGHT.sky + DULL.light * DULL.sky) / (BRIGHT.light + DULL.light);

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('the sun’s energy at a point, from PVGIS', () => {
  it('the year with the far hills left out, and the sky’s share weighed by each month’s light', async () => {
    answering({
      [YEAR]: [{ status: status.ok, body: yearBody() }],
      [MONTHS]: [{ status: status.ok, body: monthsBody }],
    });
    const answer = await new PvgisEnergySource().sunEnergyAt(sangli);
    expect(answer).toEqual({
      database: 'ERA5',
      yearKwhPerKwp: SANGLI_YEAR_KWH,
      skyShare: WEIGHED_SKY,
    });
    const year = asked.find((url) => url.pathname === YEAR);
    expect(year?.searchParams.get('usehorizon')).toBe('0');
    expect(year?.searchParams.get('loss')).toBe('0');
    expect(year?.searchParams.get('optimalinclination')).toBe('1');
    expect(year?.searchParams.get('lat')).toBe('16.8367');
    const months = asked.find((url) => url.pathname === MONTHS);
    expect(months?.searchParams.get('d2g')).toBe('1');
    expect(months?.searchParams.get('horirrad')).toBe('1');
    expect(months?.searchParams.get('usehorizon')).toBe('0');
  });

  it('over the sea: none to give', async () => {
    answering({
      [YEAR]: [{ status: BAD_REQUEST, body: SEA }],
      [MONTHS]: [{ status: BAD_REQUEST, body: SEA }],
    });
    expect(await new PvgisEnergySource().sunEnergyAt(sangli)).toBeNull();
  });

  it.each([
    [
      'the year not answering',
      { status: status.serverError },
      { status: status.ok, body: monthsBody },
    ],
    [
      'the months not answering',
      { status: status.ok, body: yearBody() },
      { status: status.serverError },
    ],
    [
      'a database unknown here',
      { status: status.ok, body: yearBody('PVGIS-NSRDB') },
      { status: status.ok, body: monthsBody },
    ],
    [
      'a refusal that is not the sea',
      { status: BAD_REQUEST, body: { message: 'Wrong value for lat' } },
      { status: status.ok, body: monthsBody },
    ],
    [
      'months with no light',
      { status: status.ok, body: yearBody() },
      { status: status.ok, body: { outputs: { monthly: [{ 'H(h)_m': 0, Kd: 0.3 }] } } },
    ],
  ])('%s: rejects, so the studio says it did not answer', async (_, year, months) => {
    answering({ [YEAR]: [year], [MONTHS]: [months] });
    await expect(new PvgisEnergySource().sunEnergyAt(sangli)).rejects.toThrow();
  });

  it('the proposal’s monthly yield over the sea: rejects, so step 4 fills from the estimate', async () => {
    answering({ [YEAR]: [{ status: BAD_REQUEST, body: SEA }] });
    await expect(new PvgisEnergySource().monthlyYield(sangli)).rejects.toThrow();
  });
});
