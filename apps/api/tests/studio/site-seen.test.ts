import { randomUUID } from 'node:crypto';
import type { DesignDetail, SaveSite } from '@heliogrid/contracts';
import { EMPTY_STUDIO_DOCUMENT, FOUNDER_ROLE } from '@heliogrid/domain';
import { HttpStatus } from '@nestjs/common';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { skipWithoutDatabase } from '../support/fixture';
import {
  aDesign,
  aLead,
  aSite,
  aStaffedCompany,
  detailOf,
  documentOf,
  openStudioWorld,
  refusalOf,
  type StudioWorld,
  saveSite,
} from './support';

/**
 * A Site details form left open while someone else saves the site: its save carries the site as
 * the form read it, and the server refuses it (`site_changed`) when the site no longer reads so —
 * nothing is written, and the newer save stands. A save without it, from an older client, is taken
 * as before.
 */

const here = aStaffedCompany('Site Seen EPC', { owner: [FOUNDER_ROLE] });

/** The site and the mount as a read gave them: what a form sends back with its save. */
const seenOf = ({ site, design }: DesignDetail): NonNullable<SaveSite['seen']> => ({
  ...site,
  mount: design.mount,
});
/** A pin about 22 m north of `aSite`'s. */
const NEWER_PIN = { latitude: 16.8369, longitude: 74.5966 };

const skip = skipWithoutDatabase(
  'SITE SEEN PROOF',
  'That a form left open never writes over a newer save of the site is UNPROVEN on the wire in this run.',
);

describe.skipIf(skip)('A save made on an older read of the site, over HTTP', () => {
  let world: StudioWorld;
  const owner = () => world.as(here.members.owner);

  beforeAll(async () => {
    world = await openStudioWorld([here]);
  });

  afterAll(async () => {
    await world.close();
  });

  /** A design whose site is saved, and the read a form opened from. */
  async function anOpenForm() {
    const made = await aDesign(owner(), await aLead(owner()));
    const designId = made.design.id;
    expect((await saveSite(owner(), designId)).status).toBe(HttpStatus.OK);
    const opened = (await detailOf(owner(), designId)).body;
    return { designId, opened, leadId: opened.subject.leadId };
  }
  const pinOf = async (designId: string) => (await detailOf(owner(), designId)).body.site.pin;

  it('a save on the read that still stands is taken, and the next one on its answer too', async () => {
    const { designId, opened } = await anOpenForm();
    const first = await saveSite(owner(), designId, aSite({ name: 'Mine', seen: seenOf(opened) }));
    expect(first.status).toBe(HttpStatus.OK);
    const again = await saveSite(
      owner(),
      designId,
      aSite({ name: 'Mine again', seen: seenOf(first.body) }),
    );
    expect(again.status).toBe(HttpStatus.OK);
    expect(again.body.site.name).toBe('Mine again');
  });

  it.each<[string, Partial<SaveSite>]>([
    ['the pin', { pin: NEWER_PIN }],
    ['the name', { name: 'Sharma house' }],
    ['the address', { address: null }],
    ['the state', { area: { area: 'IN-TN', district: null }, utilityOperator: 'TANGEDCO' }],
    ['the operator', { utilityOperator: null }],
    ['the phase', { supplyPhase: 'three' }],
    ['the load', { sanctionedLoadKw: 9 }],
    ['roof or ground', { mount: 'ground' }],
  ])(
    'someone saved %s since the form opened: refused, and the newer save stands',
    async (_, newer) => {
      const { designId, opened } = await anOpenForm();
      const saved = await saveSite(owner(), designId, aSite(newer));
      expect(saved.status).toBe(HttpStatus.OK);
      const stale = await saveSite(owner(), designId, aSite({ seen: seenOf(opened) }));
      expect(stale.status).toBe(HttpStatus.UNPROCESSABLE_ENTITY);
      expect(refusalOf(stale)).toBe('site_changed');
      expect((await detailOf(owner(), designId)).body).toEqual(saved.body);
    },
  );

  it('a save from another design of the same lead moves the site under this one', async () => {
    const { designId, opened, leadId } = await anOpenForm();
    const sibling = await aDesign(owner(), leadId);
    expect((await saveSite(owner(), sibling.design.id, aSite({ pin: NEWER_PIN }))).status).toBe(
      HttpStatus.OK,
    );
    const stale = await saveSite(owner(), designId, aSite({ seen: seenOf(opened) }));
    expect(refusalOf(stale)).toBe('site_changed');
    expect(await pinOf(designId)).toEqual(NEWER_PIN);
  });

  it('an older client that sends no read is taken as before', async () => {
    const { designId } = await anOpenForm();
    await saveSite(owner(), designId, aSite({ pin: NEWER_PIN }));
    const older = await saveSite(owner(), designId, aSite());
    expect(older.status).toBe(HttpStatus.OK);
    expect(await pinOf(designId)).toEqual(aSite().pin);
  });

  it('is asked before the roofs: a stale form never asks to clear roofs it has not seen', async () => {
    const { designId, opened } = await anOpenForm();
    const drawn = await owner().call('PUT', `/designs/${designId}/document`, {
      baseVersion: 0,
      document: {
        ...EMPTY_STUDIO_DOCUMENT,
        picture: 'sky',
        roofs: [
          {
            id: randomUUID(),
            corners: [
              { east: 0, north: 0 },
              { east: 8, north: 0 },
              { east: 8, north: 6 },
            ],
            edges: ['traced', 'traced', 'traced'],
            tracedOn: 'sky',
            height: null,
          },
        ],
      },
      opening: randomUUID(),
    });
    expect(drawn.status).toBe(HttpStatus.OK);
    await saveSite(owner(), designId, aSite({ name: 'Sharma house' }));
    const farAway = { latitude: 18.5204, longitude: 73.8567 };
    const stale = await saveSite(owner(), designId, aSite({ pin: farAway, seen: seenOf(opened) }));
    expect(refusalOf(stale)).toBe('site_changed');
    expect((await documentOf(owner(), designId)).body.version).toBe(1);
  });

  it('a read that is not a whole site is refused by its field', async () => {
    const { designId, opened } = await anOpenForm();
    const { mount: _, ...noMount } = seenOf(opened);
    const reply = await owner().call('PUT', `/designs/${designId}/site`, {
      ...aSite(),
      seen: noMount,
    });
    expect(reply.status).toBe(HttpStatus.BAD_REQUEST);
  });
});
