'use client';
import type {
  SkyGround,
  SkyGroundWire,
  SkyPicturePiece,
  SkyPictureWire,
} from '@heliogrid/contracts';
import {
  creditAt,
  type LaidTile,
  metresPerPixelAt,
  type Read,
  tileAddressOf,
  tilesCovering,
} from '@heliogrid/domain';
import { useQuery } from '@tanstack/react-query';
import { useRepositories } from './context';
import { useRead } from './read';

/** The ground plan is asked again this long before its tile session ends. */
const RENEW_BEFORE_MS = 60_000;
/** A browser's longest timer, about 24.8 days: a later renewal waits for the next opening. */
const LONGEST_WAIT_MS = 2_147_483_647;
/**
 * The line-up reads Google's zoom 18 — the picture today's roofs were lined up on — over the
 * height map's ground, which reaches at most 100 m from the pin: this half-side covers it.
 */
const LINE_UP_ZOOM = 18;
const LINE_UP_HALF_M = 110;

/** How the studio's ground is drawn this opening: still asked, the plan, or the fallback. */
export type SkyGroundChoice = 'waiting' | 'ground' | 'fallback';

/**
 * The ground plan or the fallback (`T-M05-002`): the plan while it is asked, the fallback when the
 * route failed (an api older than it answers 404), answered none, or its wide picture did not load
 * in the browser (`refused`) — then today's sky picture route draws the ground.
 */
export function groundChoiceOf(read: Read<SkyGroundWire>, refused: boolean): SkyGroundChoice {
  if (refused || read.kind === 'failed') return 'fallback';
  if (read.kind !== 'ready') return 'waiting';
  return read.value.kind === 'ground' ? 'ground' : 'fallback';
}

/** The wait until the plan is asked again: a minute before its tile session ends. */
export function renewalOf(plan: SkyGroundWire | undefined, now: number): number | false {
  if (plan?.kind !== 'ground') return false;
  const wait = Date.parse(plan.tiles.endsAt) - RENEW_BEFORE_MS - now;
  return Math.min(Math.max(wait, RENEW_BEFORE_MS), LONGEST_WAIT_MS);
}

/**
 * The site's ground plan (`T-M05-002`, the owner's plan of 11 Dec 2026), asked once per opening
 * and again before its tile session ends. The browser loads its pictures and tiles from Google.
 */
export function useSkyGround(
  designId: string,
  enabled: boolean,
  designKey: readonly unknown[],
): Read<SkyGroundWire> {
  const repositories = useRepositories();
  const query = useQuery({
    queryKey: [...designKey, 'sky-ground'],
    queryFn: ({ signal }) => repositories.studio.skyGround(designId, signal),
    enabled,
    staleTime: Number.POSITIVE_INFINITY,
    refetchInterval: (query) => renewalOf(query.state.data, Date.now()),
    gcTime: 0,
  });
  return useRead(query);
}

/** A picture of the plan as a piece of the sky picture: its address and its ground. */
const pieceOf = ({ address, west, south, east, north }: SkyGround['wide']): SkyPicturePiece => ({
  image: address,
  west,
  south,
  east,
  north,
});

/**
 * The plan in the sky picture's own shape, so every reader of the sky picture reads it unchanged:
 * the wide picture is its piece and sets the opening view, Google's sharpest at the pin its
 * sharpness and how close the camera comes, and Google's line its credit. The wider picture and
 * the tiles ride beside it (`SkyGroundShown`).
 */
export function skyPictureOfGround(plan: SkyGround): Extract<SkyPictureWire, { kind: 'picture' }> {
  return {
    kind: 'picture',
    source: plan.source,
    credit: creditAt(plan.credits, plan.wide.zoom),
    metresPerPixel: metresPerPixelAt(plan.pin.latitude, plan.sharpestZoom),
    takenOn: null,
    pieces: [pieceOf(plan.wide)],
    around: [],
    aroundMetresPerPixel: plan.wide.metresPerPixel,
  };
}

/** A tile as a piece the page loads: its address and the ground it covers. */
export const tilePieceOf = (plan: SkyGround, tile: LaidTile): SkyPicturePiece => ({
  image: tileAddressOf(plan.tiles.address, tile),
  ...tile.box,
});

/**
 * What the automatic line-up reads from the plan: always Google's zoom 18 over the height map, so
 * a saved roof's heights stay where they were read — the wide picture itself on a roof design
 * (the same picture as the sky picture route's surround, credit strip and all, in its pixels and
 * its box alike), else the zoom 18 tiles round the pin (at most 9).
 */
export function lineUpPiecesOfGround(plan: SkyGround): readonly SkyPicturePiece[] {
  if (plan.wide.zoom === LINE_UP_ZOOM) return [pieceOf(plan.wide)];
  const half = LINE_UP_HALF_M;
  const box = { west: -half, south: -half, east: half, north: half };
  return tilesCovering(plan.pin, box, LINE_UP_ZOOM).map((tile) => tilePieceOf(plan, tile));
}
