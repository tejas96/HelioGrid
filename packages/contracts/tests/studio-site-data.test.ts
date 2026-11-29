import { describe, expect, it } from 'vitest';
import { siteDataSchema } from '../src/studio/site-data';

/**
 * The site data's reply across a release (`CLAUDE.md` §8, `T-M05-002g`): the sun's energy is new on
 * it. A reply from an api before it (no field) still reads; a reader before it drops the field and
 * reads the rest; a share past its bounds is refused.
 */

const before = {
  source: 'none',
  quality: null,
  dataOn: null,
  areas: [],
  buildings: [],
  eaves: [],
  faces: [],
  straightDown: null,
  farHorizon: null,
  timeZone: 'Asia/Kolkata',
  credits: [],
  gaps: ['heights_not_covered'],
};
const sunEnergy = { database: 'ERA5', yearKwhPerKwp: 1754.46, skyShare: 0.295 };
const after = { ...before, sunEnergy, credits: ['pvgis'] };

describe('the site data’s reply and the sun’s energy', () => {
  it('a reply with the sun’s energy reads', () => {
    expect(siteDataSchema.parse(after).sunEnergy).toEqual(sunEnergy);
  });

  it('a reply from an api before it reads, with no energy', () => {
    expect(siteDataSchema.parse(before).sunEnergy ?? null).toBeNull();
  });

  it('a reader before it drops the field and reads the rest', () => {
    const older = siteDataSchema.omit({ sunEnergy: true });
    const read = older.parse(after) as Record<string, unknown>;
    expect(read.sunEnergy).toBeUndefined();
    expect(read.credits).toEqual(['pvgis']);
  });

  it('a database this release does not know still reads (an open vocabulary)', () => {
    const later = { ...after, sunEnergy: { ...sunEnergy, database: 'SARAH4' } };
    expect(siteDataSchema.parse(later).sunEnergy?.database).toBe('SARAH4');
  });

  it.each([
    ['a sky share above 1', { ...sunEnergy, skyShare: 1.2 }],
    ['a negative year', { ...sunEnergy, yearKwhPerKwp: -1 }],
  ])('%s is refused', (_, energy) => {
    expect(siteDataSchema.safeParse({ ...after, sunEnergy: energy }).success).toBe(false);
  });

  it('none is a plain null', () => {
    expect(siteDataSchema.parse({ ...before, sunEnergy: null }).sunEnergy).toBeNull();
  });
});
