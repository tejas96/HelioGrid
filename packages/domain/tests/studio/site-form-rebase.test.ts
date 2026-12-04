import { describe, expect, it } from 'vitest';
import { type SiteSeen, sameSiteSeen } from '../../src/studio/site';
import { type SiteForm, siteFormOf, siteFormRebased } from '../../src/studio/site-form';
import { NO_SITE, SANGLI, stepped } from './site-form-support';

/** The site as a form opened it, and the same site as someone else then saved it. */
const KUPWAD = { latitude: 16.882657, longitude: 74.641221 };
const MOVED = { latitude: 16.882857, longitude: 74.641221 };
const OPENED: SiteSeen = {
  ...NO_SITE,
  name: 'Roof QA Pune',
  address: 'MIDC Kupwad',
  pin: KUPWAD,
  area: { area: 'IN-MH', district: null },
  supplyPhase: 'single',
  mount: 'roof',
};
const formOf = (seen: SiteSeen): SiteForm => {
  const { mount, ...site } = seen;
  return siteFormOf(
    { ...site, supplyPhase: site.supplyPhase === 'three' ? 'three' : 'single' },
    mount === 'ground' ? 'ground' : 'roof',
    null,
  );
};

describe('whether the site is still the one a form opened from', () => {
  it.each<[string, Partial<SiteSeen>, boolean]>([
    ['nothing changed', {}, true],
    ['the pin moved by a metre', { pin: { latitude: 16.882666, longitude: 74.641221 } }, false],
    ['the pin was taken away', { pin: null }, false],
    ['the name', { name: 'Roof QA Sangli' }, false],
    ['the name emptied', { name: null }, false],
    ['the address', { address: null }, false],
    ['the district', { area: { area: 'IN-MH', district: 'Sangli' } }, false],
    ['the state', { area: null }, false],
    ['the operator', { utilityOperator: 'MSEDCL' }, false],
    ['the phase', { supplyPhase: 'three' }, false],
    ['a phase this build does not know', { supplyPhase: 'split' }, false],
    ['the load', { sanctionedLoadKw: 5 }, false],
    ['the load of zero against none', { sanctionedLoadKw: 0 }, false],
    ['the mount', { mount: 'ground' }, false],
  ])('%s', (_, change, same) => {
    expect(sameSiteSeen(OPENED, { ...OPENED, ...change })).toBe(same);
    expect(sameSiteSeen({ ...OPENED, ...change }, OPENED)).toBe(same);
  });

  it('reads a pin and an area by their values, not as the same object', () => {
    const copy: SiteSeen = {
      ...OPENED,
      pin: { ...KUPWAD },
      area: { area: 'IN-MH', district: null },
    };
    expect(sameSiteSeen(OPENED, copy)).toBe(true);
  });
});

describe('a newer save meets an open form', () => {
  const opened = formOf(OPENED);
  const newer = formOf({ ...OPENED, name: 'Roof QA Sangli', pin: MOVED, supplyPhase: 'three' });

  it('a form no one touched becomes the newer site whole', () => {
    expect(siteFormRebased(opened, opened, newer)).toEqual(newer);
  });

  it('keeps what the person changed and takes every other fact from the newer site', () => {
    const typed = stepped(opened, { kind: 'load-typed', load: '7' });
    expect(siteFormRebased(opened, typed, newer)).toEqual({ ...newer, sanctionedLoad: '7' });
  });

  it('keeps the pin the person moved, with its figures, over the newer pin', () => {
    const moved = stepped(opened, { kind: 'pin-moved', point: SANGLI });
    const rebased = siteFormRebased(opened, moved, newer);
    expect(rebased).toMatchObject({ pin: SANGLI, latitude: '16.83670', name: 'Roof QA Sangli' });
    expect(rebased.supplyPhase).toBe('three');
  });

  it('keeps figures the person is still typing, though the pin has not been read from them', () => {
    const typing = stepped(opened, { kind: 'coordinates-typed', latitude: '16.9' });
    const rebased = siteFormRebased(opened, typing, newer);
    expect(rebased).toMatchObject({ latitude: '16.9', pin: KUPWAD, placed: KUPWAD });
  });

  it('moves the figures with the newer pin, so reading them back keeps the newer pin', () => {
    const rebased = siteFormRebased(opened, opened, newer);
    expect(stepped(rebased, { kind: 'coordinates-read' }).pin).toEqual(MOVED);
  });

  it('keeps the way the person gives the place', () => {
    const byNumbers = stepped(opened, { kind: 'mode-picked', mode: 'coordinates' });
    expect(siteFormRebased(opened, byNumbers, newer).mode).toBe('coordinates');
  });

  it('keeps a state and operator the person picked as one, never half of each', () => {
    const picked = stepped(opened, { kind: 'operator-picked', operator: 'MSEDCL' });
    const elsewhere = formOf({ ...OPENED, area: { area: 'IN-TN', district: null } });
    expect(siteFormRebased(opened, picked, elsewhere)).toMatchObject({
      area: { area: 'IN-MH', district: null },
      utilityOperator: 'MSEDCL',
    });
  });

  it('a place the person found keeps the state it lies in, though that state did not change', () => {
    const found = stepped(opened, {
      kind: 'place-found',
      place: { address: 'Vishrambag, Sangli', pin: SANGLI, area: 'IN-MH', inMarket: true },
    });
    const elsewhere = formOf({
      ...OPENED,
      area: { area: 'IN-TN', district: null },
      utilityOperator: 'TANGEDCO',
    });
    expect(siteFormRebased(opened, found, elsewhere)).toMatchObject({
      pin: SANGLI,
      area: { area: 'IN-MH', district: null },
      utilityOperator: null,
    });
  });

  it('a person who changed every fact keeps all of them', () => {
    const all = stepped(
      opened,
      { kind: 'name-typed', name: 'Mine' },
      { kind: 'mount-picked', mount: 'ground' },
      { kind: 'pin-moved', point: SANGLI },
      { kind: 'area-picked', area: 'IN-TN' },
      { kind: 'phase-picked', phase: 'single' },
      { kind: 'phase-picked', phase: 'three' },
      { kind: 'load-typed', load: '3' },
    );
    expect(siteFormRebased(opened, all, newer)).toEqual(all);
  });
});
