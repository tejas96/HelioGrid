import { IN_FORMATS } from '@heliogrid/domain';
import { waitFor } from '@testing-library/react';
import { expect } from 'vitest';
import { useSiteDetailsScreen } from '../../src/react/use-site-details-screen';
import { aDesign, designId, mountedOver, origin } from './studio-origin';

/** What the Site details proofs share: the screen mounted over the origin, opened, and what it sent. */

const MARKET = { formats: IN_FORMATS, language: 'en' } as const;
const SITE_PATH = `/designs/${designId(1)}/site`;

export function mounted(id = designId(1)) {
  const moved: string[] = [];
  const view = mountedOver(() =>
    useSiteDetailsScreen(id, MARKET, { toDesign: (to) => moved.push(to) }),
  );
  return { view, moved };
}

export async function opened() {
  origin.designs = origin.designs.length === 0 ? [aDesign(1)] : origin.designs;
  const world = mounted();
  await waitFor(() => expect(world.view.result.current.read.kind).toBe('ready'));
  return world;
}

export type World = Awaited<ReturnType<typeof opened>>;
export const shown = ({ view }: World) => {
  const { read } = view.result.current;
  if (read.kind !== 'ready') throw new Error(`the screen reads ${read.kind}`);
  return read.value;
};
export const sitesSent = () => origin.writes.filter((write) => write.path === SITE_PATH);
