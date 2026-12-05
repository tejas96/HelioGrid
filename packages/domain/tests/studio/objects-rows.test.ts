import { describe, expect, it } from 'vitest';
import type { StudioDocument } from '../../src/studio/document';
import { objectDrawCostOf } from '../../src/studio/object-draw-plan';
import { objectOfKind, objectsAdded, objectsOf } from '../../src/studio/objects-edit';
import {
  objectPartsAt,
  objectRowsKept,
  objectSpanOf,
  partsOfObject,
} from '../../src/studio/objects-rows';
import { objectShadeOf } from '../../src/studio/objects-shade';
import type { RoofScene } from '../../src/studio/roof-scene';
import { OBJECTS_MAX, type SiteObject } from '../../src/studio/site-objects';
import { box, designOf, roofOf } from './roof-meet-support';

/**
 * A thing kept in rows (`T-M05-003`; owner 2026-12-05: "three tanks are one thing"): one stored
 * thing whose parts stand along its own sides round its middle — drawn, shading and counted part
 * by part, picked, moved and kept as one.
 */
const ROOF = roofOf('r', box(0, 0, 20, 20));
const SCENE: Pick<RoofScene, 'prisms' | 'faces' | 'levels'> = {
  prisms: [
    { roof: 0, part: 'body', outer: box(0, 0, 20, 20), holes: [], footM: 0, topM: 9, top: 'roof' },
  ],
  faces: [],
  levels: [{ footM: 0, topM: 9 }],
};
const tank = objectOfKind('t', 'water_tank_stand', { at: { east: 5, north: 15 }, on: 'r' });
const with_ = (...objects: SiteObject[]): StudioDocument => ({ ...designOf(ROOF), objects });
const PART = { width: 1.2, depth: 1 };
const near = (a: { east: number; north: number }, b: { east: number; north: number }) => {
  expect(a.east).toBeCloseTo(b.east, 6);
  expect(a.north).toBeCloseTo(b.north, 6);
};

describe('a thing in rows: its span and its parts', () => {
  it.each([
    ['alone', undefined, 1.2, 1],
    ['three across, 0.5 m apart', { across: 3, down: 1, gapM: 0.5 }, 4.6, 1],
    ['two by two, touching', { across: 2, down: 2, gapM: 0 }, 2.4, 2],
  ])('%s spans %s m by %s m', (_, rows, width, depth) => {
    const span = objectSpanOf(PART, rows);
    expect(span.width).toBeCloseTo(width, 6);
    expect(span.depth).toBeCloseTo(depth, 6);
  });

  it('its parts stand round its middle, the first at the north-west end, turned with it', () => {
    const rows = { across: 3, down: 1, gapM: 0.5 };
    const at = { east: 10, north: 10 };
    const parts = objectPartsAt(at, 0, PART, rows);
    expect(parts).toHaveLength(3);
    near(parts[0] as never, { east: 8.3, north: 10 });
    near(parts[1] as never, at);
    near(parts[2] as never, { east: 11.7, north: 10 });
    // Turned a quarter clockwise, the row runs north to south.
    const turned = objectPartsAt(at, 90, PART, rows);
    near(turned[0] as never, { east: 10, north: 11.7 });
    near(turned[2] as never, { east: 10, north: 8.3 });
  });
});

describe('Rows kept on a thing', () => {
  it('the first part stays where the thing stood; one Undo-able change', () => {
    const doc = objectRowsKept(with_(tank), 't', { across: 3, down: 2, gapM: 0.5 });
    const kept = objectsOf(doc as StudioDocument)[0] as SiteObject;
    expect(kept.rows).toEqual({ across: 3, down: 2, gapM: 0.5 });
    expect(objectsOf(doc as StudioDocument)).toHaveLength(1);
    near(partsOfObject(kept)[0] as never, tank.at);
  });

  it('a row set back to one is a thing alone again, where its first part stood', () => {
    const row = objectRowsKept(with_(tank), 't', { across: 3, down: 1, gapM: 0.5 });
    const alone = objectRowsKept(row as StudioDocument, 't', { across: 1, down: 1, gapM: 0.5 });
    const kept = objectsOf(alone as StudioDocument)[0] as SiteObject;
    expect(kept.rows).toBeUndefined();
    near(kept.at, tank.at);
  });

  it.each([
    ['a part of a tank', { across: 2.4, down: 1, gapM: 0.5 }, { across: 2, down: 1, gapM: 0.5 }],
    ['past the most', { across: 40, down: 1, gapM: 0.5 }, { across: 12, down: 1, gapM: 0.5 }],
    ['a gap under nothing', { across: 3, down: 1, gapM: -1 }, { across: 3, down: 1, gapM: 0 }],
  ])('%s is kept to its ends', (_, asked, rows) => {
    const doc = objectRowsKept(with_(tank), 't', asked);
    expect(objectsOf(doc as StudioDocument)[0]?.rows).toEqual(rows);
  });

  it(`counts parts against the design's cap of ${OBJECTS_MAX}`, () => {
    const vents = (count: number) =>
      Array.from({ length: count }, (_, i) =>
        objectOfKind(`m${i}`, 'vent_pipe', { at: { east: 1, north: 1 }, on: 'r' }),
      );
    // 497 others and the tank: a row of 3 makes 500, a row of 4 one too many.
    const doc = with_(tank, ...vents(OBJECTS_MAX - 3));
    expect(objectRowsKept(doc, 't', { across: 3, down: 1, gapM: 0.5 })).not.toBeNull();
    expect(objectRowsKept(doc, 't', { across: 4, down: 1, gapM: 0.5 })).toBeNull();
    // 498 others: one more thing fits, a row of 3 does not.
    const row = { ...tank, id: 'n', rows: { across: 3, down: 1, gapM: 0.5 } };
    expect(objectsAdded(with_(...vents(OBJECTS_MAX - 2)), [row])).toBeNull();
    expect(objectsAdded(with_(...vents(OBJECTS_MAX - 2)), [tank])).not.toBeNull();
  });
});

describe('each part counts where it must', () => {
  it('each part casts its own shade, and a part past the roof stands on the ground', () => {
    const one = objectShadeOf(with_(tank), SCENE).prisms;
    const row = { ...tank, rows: { across: 3, down: 1, gapM: 0.5 } };
    const three = objectShadeOf(with_(row), SCENE).prisms;
    expect(three).toHaveLength(one.length * 3);
    // At the roof's west edge, a row of five reaches past it: its two west parts stand on the
    // ground (their shade boxes start under the roof's top at 9 m), the other three on the roof.
    const edge = { ...tank, at: { east: 1, north: 15 }, rows: { across: 5, down: 1, gapM: 0.5 } };
    const prisms = objectShadeOf(with_(edge), SCENE).prisms;
    expect(prisms.filter((p) => p.footM < 9)).toHaveLength(2 * one.length);
    expect(prisms.filter((p) => p.footM >= 9)).toHaveLength(3 * one.length);
  });

  it('a row costs its triangles once per part', () => {
    const drawn = new Map([['t', 'lod0' as const]]);
    const one = objectDrawCostOf([{ id: 't', kind: 'water_tank_stand', rank: 0 }], drawn);
    const three = objectDrawCostOf(
      [{ id: 't', kind: 'water_tank_stand', rank: 0, parts: 3 }],
      drawn,
    );
    expect(three.triangles).toBe(one.triangles * 3);
    expect(three.calls).toBe(one.calls);
  });
});
