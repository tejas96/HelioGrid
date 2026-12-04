'use client';
import type { SiteDataWire } from '@heliogrid/contracts';
import type { Coordinate, Read, Roof, RoofScene, SiteLineUp } from '@heliogrid/domain';
import { foundObjectsOf, ownBuildingsOf, type SiteGrids } from '@heliogrid/domain/studio-kernel';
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

/**
 * The things the site data shows round the roofs (`T-M05-003`, chunk 4): read from the data the
 * design already has, with no new call, once the step is in hand and again when a roof changes.
 * The map is drawn moved by the line-up: the finder reads in the map's own places, and its finds
 * are moved back onto the picture.
 */
/** The reads that carry nothing, one object each, so a part that shows them never draws again. */
const LOADING: FoundRead = { kind: 'loading' };
const EMPTY: FoundRead = { kind: 'empty' };

export function useFoundObjects(input: FoundInput): FoundRead {
  const { here, read, grids, lineUp, roofs, scene, pin } = input;
  return useMemo((): FoundRead => {
    // A read still out, or failed (the site data's own note says so): nothing to say yet.
    if (read.kind === 'loading' || read.kind === 'failed') return LOADING;
    if (read.kind !== 'ready' || grids === null || grids.areas.length === 0 || pin === null) {
      return EMPTY;
    }
    if (!here) return LOADING;
    const toMap = (p: { east: number; north: number }) => ({
      east: p.east - lineUp.east,
      north: p.north - lineUp.north,
    });
    const own = ownBuildingsOf(grids, roofs, lineUp).map((building) => building.outline);
    const things = foundObjectsOf({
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
    });
    const back = (p: { east: number; north: number }) => ({
      east: p.east + lineUp.east,
      north: p.north + lineUp.north,
    });
    return {
      kind: 'ready',
      value: things.map((thing) => ({
        ...thing,
        at: back(thing.at),
        footM: thing.footM + lineUp.lift,
        outline: thing.outline?.map(back) ?? null,
      })),
    };
  }, [here, read.kind, grids, lineUp, roofs, scene.levels, pin]);
}
