import { ENERGY_SOURCE_OF_RECORD } from '@heliogrid/contracts';
import { FOUNDER_ROLE } from '@heliogrid/domain';
import { HttpStatus } from '@nestjs/common';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import type { MemoryEnergySource } from '../../src/modules/proposals/internal/energy-source.memory';
import { uncoveredLatitude } from '../../src/modules/studio/internal/sky-picture-source.memory';
import { skipWithoutDatabase } from '../support/fixture';
import { place } from './site-data-support';
import {
  aDesign,
  aLead,
  aSite,
  aStaffedCompany,
  openStudioWorld,
  preset,
  type StudioWorld,
  saveSite,
  siteDataOf,
} from './support';

/**
 * The sun's energy on a design's site data over HTTP (`T-M05-002g`): PVGIS's year and sky share
 * beside the heights, with its credit; a source that does not answer said in the gaps while the
 * rest still comes; none over the sea, with no gap; never asked for a design with no place or for
 * another company. That it is kept for a place is `site-data-kept.test.ts`'s.
 */

const here = aStaffedCompany('Sun Energy EPC', {
  owner: [FOUNDER_ROLE],
  viewer: [preset.sales_manager],
});
const there = aStaffedCompany('Sun Energy Other EPC', { owner: [FOUNDER_ROLE] });

const skip = skipWithoutDatabase(
  'SUN ENERGY PROOF',
  'That a site’s data carries the sun’s energy, and what happens when PVGIS fails, is UNPROVEN on the wire in this run.',
);

/** PVGIS's answer for Sangli (2026-11-29): the year with the far hills left out, and the sky's share. */
const SUN_ENERGY = { database: 'ERA5', yearKwhPerKwp: 1754.46, skyShare: 0.295 } as const;

describe.skipIf(skip)('A site’s sun energy, over HTTP against a migrated database', () => {
  let world: StudioWorld;
  const owner = () => world.as(here.members.owner);
  const energy = () =>
    world.http.app.get<MemoryEnergySource>(ENERGY_SOURCE_OF_RECORD, { strict: false });

  beforeAll(async () => {
    world = await openStudioWorld([here, there]);
  });

  afterAll(async () => {
    await world.close();
  });

  afterEach(() => {
    energy().sunEnergyWith(null);
  });

  async function aSitedDesign(pin = place()): Promise<string> {
    const made = await aDesign(owner(), await aLead(owner()));
    expect((await saveSite(owner(), made.design.id, aSite({ pin }))).status).toBe(HttpStatus.OK);
    return made.design.id;
  }

  it('PVGIS’s year and sky share, with its credit, beside the heights', async () => {
    energy().sunEnergyWith(SUN_ENERGY);
    const data = (await siteDataOf(owner(), await aSitedDesign())).body;
    expect(data.sunEnergy).toEqual(SUN_ENERGY);
    expect(data.credits).toContain('pvgis');
    expect(data.source).toBe('google_solar');
    expect(data.gaps).toEqual([]);
  });

  it('a member who reads the lead reads it too', async () => {
    energy().sunEnergyWith(SUN_ENERGY);
    const reply = await siteDataOf(world.as(here.members.viewer), await aSitedDesign());
    expect(reply.status).toBe(HttpStatus.OK);
    expect(reply.body.sunEnergy).toEqual(SUN_ENERGY);
  });

  it('PVGIS not answering: said, and the heights and the far hills still come', async () => {
    energy().sunEnergyWith('down');
    const data = (await siteDataOf(owner(), await aSitedDesign())).body;
    expect(data.sunEnergy).toBeNull();
    expect(data.gaps).toEqual(['energy_not_answered']);
    expect(data.source).toBe('google_solar');
    expect(data.farHorizon).not.toBeNull();
  });

  it('a place with no energy to give (over the sea): none, and no gap', async () => {
    const data = (await siteDataOf(owner(), await aSitedDesign(place(uncoveredLatitude)))).body;
    expect(data.sunEnergy).toBeNull();
    expect(data.gaps).not.toContain('energy_not_answered');
    expect(data.credits).not.toContain('pvgis');
  });

  it('a design with no place asks no energy', async () => {
    energy().sunEnergyWith(SUN_ENERGY);
    const made = await aDesign(owner(), await aLead(owner()));
    const asked = energy().sunAsked.length;
    expect((await siteDataOf(owner(), made.design.id)).body.sunEnergy).toBeNull();
    expect(energy().sunAsked).toHaveLength(asked);
  });

  it("another company's design is not found, and asks no energy", async () => {
    energy().sunEnergyWith(SUN_ENERGY);
    const designId = await aSitedDesign();
    const asked = energy().sunAsked.length;
    expect((await siteDataOf(world.as(there.members.owner), designId)).status).toBe(
      HttpStatus.NOT_FOUND,
    );
    expect(energy().sunAsked).toHaveLength(asked);
  });
});
