'use client';
import type { SiteDataWire } from '@heliogrid/contracts';
import type {
  Coordinate,
  FoundObject,
  GroundPoint,
  Read,
  Roof,
  RoofScene,
  SiteLineUp,
} from '@heliogrid/domain';
import {
  bumpAt,
  foundObjectsOf,
  ownBuildingsOf,
  type SiteGrids,
} from '@heliogrid/domain/studio-kernel';
import { useMemo } from 'react';
import type { FoundRead } from './objects-screen-of';

export interface FoundInput {
  /** The Objects step is in hand: the finder runs only then. */
  readonly here: boolean;
  readonly read: Read<SiteDataWire>;
  readonly grids: SiteGrids | null;
  readonly lineUp: SiteLineUp;
  /** The roofs on screen, and the model drawn from them. */
  readonly roofs: readonly Roof[];
  readonly scene: RoofScene;
  readonly pin: Coordinate | null;
}

/** What the scan shows raised on a roof at a point on screen (tap a bump); `null` there is none. */
export type BumpReader = (at: GroundPoint) => FoundObject | null;

/** The reads that carry nothing, one object each, so a part that shows them never draws again. */
const LOADING: FoundRead = { kind: 'loading' };
const EMPTY: FoundRead = { kind: 'empty' };

/**
 * The things the site data shows round the roofs (`T-M05-003`, chunk 4): read from the data the
 * design already has, with no new call, once the step is in hand and again when a roof changes. The
 * map is drawn moved by the line-up: the finder reads in the map's own places, and its finds are
 * moved back onto the picture. A tap on a raised part of a roof is read the same way (frame 8);
 * with no height data nothing is read.
 */
export function useFoundObjects(input: FoundInput): {
  readonly found: FoundRead;
  readonly bumpAt: BumpReader | null;
} {
  const { here, read, grids, lineUp, roofs, scene, pin } = input;
  const finder = useMemo(() => {
    if (read.kind !== 'ready' || grids === null || grids.areas.length === 0 || pin === null) {
      return null;
    }
    const toMap = (p: GroundPoint) => ({
      east: p.east - lineUp.east,
      north: p.north - lineUp.north,
    });
    const back = (p: GroundPoint) => ({
      east: p.east + lineUp.east,
      north: p.north + lineUp.north,
    });
    const shown = (thing: FoundObject): FoundObject => ({
      ...thing,
      at: back(thing.at),
      footM: thing.footM + lineUp.lift,
      outline: thing.outline?.map(back) ?? null,
    });
    const own = ownBuildingsOf(grids, roofs, lineUp).map((building) => building.outline);
    const reading = {
      areas: grids.areas,
      buildings: grids.buildings,
      own,
      roofs: roofs.map((roof, i) => ({
        id: roof.id,
        corners: roof.corners.map(toMap),
        topM: (scene.levels[i]?.topM ?? 0) - lineUp.lift,
      })),
      place: pin,
      year: new Date().getUTCFullYear(),
    };
    return { reading, toMap, shown };
  }, [read.kind, grids, lineUp, roofs, scene.levels, pin]);
  const found = useMemo((): FoundRead => {
    // A read still out, or failed (the site data's own note says why): nothing to say yet.
    if (read.kind === 'loading' || read.kind === 'failed') return LOADING;
    if (finder === null) return EMPTY;
    if (!here) return LOADING;
    return { kind: 'ready', value: foundObjectsOf(finder.reading).map(finder.shown) };
  }, [here, read.kind, finder]);
  const reader = useMemo((): BumpReader | null => {
    if (finder === null) return null;
    return (at) => {
      const bump = bumpAt(finder.reading, finder.toMap(at));
      return bump === null ? null : finder.shown(bump);
    };
  }, [finder]);
  return { found, bumpAt: reader };
}
