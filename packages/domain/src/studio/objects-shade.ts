import type { StudioDocument } from './document';
import type { GroundPoint } from './ground';
import { objectsOf } from './objects-edit';
import { partsOfObject } from './objects-rows';
import { objectFootAt } from './objects-spot';
import type { RoofScene, ScenePrism } from './roof-scene';
import type { RoofCut } from './site-map-cut';
import { objectFactsOf, objectSwitchOf, type SiteObject } from './site-objects';

/**
 * What the things add to the one shade model (`T-M05-003`, review fix): a thing added by hand casts
 * from its hidden shade shapes, as solids beside the roofs; a found thing keeps the scan's own shade
 * and casts nothing of its own, so nothing is counted twice; a found thing with Casts shadow off
 * cuts the scan's shade at its place. A shape that lets some of the sun through — a tree's crown, a
 * fence, a lattice mast — casts with its opacity, so the spots behind it keep what it lets through.
 */
/** Not a roof of the design: a thing's solid is never read as a roof's own part. */
export const OBJECT_PRISM_ROOF = -1;

const turned = (object: SiteObject, east: number, north: number): GroundPoint => {
  const rad = (-object.turnDeg * Math.PI) / 180;
  return {
    east: object.at.east + east * Math.cos(rad) - north * Math.sin(rad),
    north: object.at.north + east * Math.sin(rad) + north * Math.cos(rad),
  };
};

/** The thing's footprint corners, its keep-clear gap left out. */
function footprintOf(object: SiteObject): GroundPoint[] {
  if (object.outline !== undefined) return [...object.outline];
  const w = object.width.metres / 2;
  const d = object.depth.metres / 2;
  return [
    turned(object, -w, -d),
    turned(object, w, -d),
    turned(object, w, d),
    turned(object, -w, d),
  ];
}

/** A hand-added thing's solids: each shade shape, sized and turned as the thing is, its opacity kept. */
function castersOf(object: SiteObject, footM: number): ScenePrism[] {
  const { width, depth, height } = object;
  return objectFactsOf(object)
    .shade.filter((box) => box.opacity > 0)
    .map((box) => {
      const [e0, n0, u0] = box.from;
      const [e1, n1, u1] = box.to;
      const at = (e: number, n: number) => turned(object, e * width.metres, n * depth.metres);
      return {
        roof: OBJECT_PRISM_ROOF,
        part: 'body' as const,
        outer: [at(e0, n0), at(e1, n0), at(e1, n1), at(e0, n1)],
        holes: [],
        footM: footM + u0 * height.metres,
        topM: footM + u1 * height.metres,
        top: 'plain' as const,
        ...(box.opacity < 1 ? { opacity: box.opacity } : {}),
      };
    });
}

export interface ObjectShade {
  /** The hand-added things' solids, cast beside the roofs. */
  readonly prisms: readonly ScenePrism[];
  /** Where the scan's shade is cut: each found thing a person turned to cast none. */
  readonly cuts: readonly RoofCut[];
}

/** The things' part of the one shade model, at the places `scene` was built from. */
export function objectShadeOf(
  document: StudioDocument,
  scene: Pick<RoofScene, 'prisms' | 'faces' | 'levels'>,
): ObjectShade {
  const roofIndex = new Map(document.roofs.map((roof, i) => [roof.id, i]));
  const prisms: ScenePrism[] = [];
  const cuts: RoofCut[] = [];
  for (const object of objectsOf(document)) {
    const roof = object.on === undefined ? null : (roofIndex.get(object.on) ?? null);
    const casts = objectSwitchOf(object, 'castsShadow');
    // A thing in rows casts from each of its parts; a part past its roof's edge stands on the ground.
    const offRoof = object.rows === undefined ? undefined : 0;
    for (const at of partsOfObject(object)) {
      const footM = objectFootAt({ ...scene, walls: [], skins: [] }, roof, at, offRoof);
      partShade({ ...object, at }, footM, casts, { prisms, cuts });
    }
  }
  return { prisms, cuts };
}

/** One part's share: a hand-added part casts; a found one turned to cast none cuts the scan. */
function partShade(
  part: SiteObject,
  footM: number,
  casts: boolean,
  into: { prisms: ScenePrism[]; cuts: RoofCut[] },
): void {
  if (part.found === undefined) {
    if (casts) into.prisms.push(...castersOf(part, footM));
  } else if (!casts) {
    into.cuts.push({ outline: footprintOf(part), topM: footM + part.height.metres });
  }
}
