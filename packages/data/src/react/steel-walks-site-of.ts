import {
  type EdgeStripRule,
  filledCells,
  type GroundPoint,
  objectKindOf,
  objectsOf,
  panelCorners,
  panelSizeOf,
  pointInside,
  type RoofFacts,
  type RoofScene,
  rowCorners,
  rowLayOf,
  type SteelWalk,
  type StudioDocument,
  stairsOf,
  standsOn,
  type WalkCount,
  type WalkGuard,
  type WalkId,
  type WalkLeg,
  type WalkRoof,
  type WalkRow,
  type WalkSite,
  type WalkThing,
  type WalkUp,
  type WalkwayBuild,
  walkCarriersOf,
} from '@heliogrid/domain';
import {
  edgeStripWidthOf,
  parapetNow,
  type RoofsWorked,
  type SteelMade,
  type SteelRoofSite,
  steelSiteOf,
} from '@heliogrid/domain/studio-kernel';
import { legsOf } from './steel-legs-of';

/**
 * The design's roofs as a walkway meets them (`T-M05-005`), built once while the walkways are open:
 * each roof's outline, walls, material and slope from the steel maker's own reading of it, its rows seen
 * from above with every panel, what stands on it, where people come up, and the legs of its steel.
 */

const toGround = ([east, north]: readonly [number, number]): GroundPoint => ({ east, north });

function roofsOf(input: SiteInput, sites: readonly SteelRoofSite[]): WalkRoof[] {
  const { document, facts } = input;
  const objects = objectsOf(document);
  return document.roofs.map((roof, index): WalkRoof => {
    const site = sites[index] as SteelRoofSite;
    const parapet = parapetNow(document, roof, facts);
    // A skylight in the roof breaks under a foot as the sheet itself does.
    const skylights = site.keepOff
      .filter(
        (off) =>
          off.id !== undefined &&
          objects.some((one) => one.id === off.id && objectKindOf(one.kind) === 'skylight'),
      )
      .map((off) => off.ring.map(toGround));
    const drawn = site.floors.flatMap((floor) => floor.fragile ?? []);
    return {
      id: roof.id,
      ring: site.ring.map(toGround),
      walls: site.sideIn.map((inM) => (inM > 0 ? parapet.metres : 0)),
      wallIn: site.sideIn,
      material: site.material,
      shape: site.shape,
      slopeDeg: site.shape === 'flat' ? 0 : (roof.slope?.degrees ?? 0),
      upM: site.wallM,
      fragile: [...drawn, ...skylights],
      // The windy strip along the roof's own sides, as the steel's zones read it.
      stripM: edgeStripWidthOf(site.ring, site.wallM, input.edgeStrip),
    };
  });
}

function rowsOf({ document, tallLowM }: SiteInput): WalkRow[] {
  const panels = document.panels;
  if (panels === undefined) return [];
  return panels.rows.flatMap((row, i): WalkRow[] => {
    const kind = panels.kinds.find((one) => one.id === row.kind);
    const size = kind === undefined ? null : panelSizeOf(kind.spec, row.way);
    if (size === null) return [];
    const lay = rowLayOf(row, size);
    const lowM = row.low.metres;
    return [
      {
        id: row.id,
        number: i + 1,
        on: row.on,
        ring: rowCorners(row, lay),
        lowM,
        topM: lowM + lay.riseM,
        tall: row.hold === 'walk_under' || lowM >= tallLowM,
        panels: filledCells(row).map((cell) => panelCorners(row, lay, cell)),
      },
    ];
  });
}

/** What stands on each roof that a walkway keeps off: things, a person's free areas, rods. */
function thingsOf(document: StudioDocument, sites: readonly SteelRoofSite[]): WalkThing[] {
  return sites.flatMap((site, index) => {
    const on = document.roofs[index]?.id;
    if (on === undefined) return [];
    return site.keepOff
      .filter((off) => off.why === 'thing' || off.why === 'opening' || off.why === 'keep_free')
      .filter((off) => off.apart === undefined)
      .map((off) => ({ on, ring: off.ring.map(toGround) }));
  });
}

/** The roof's door, at the middle of the clear strip in front of the stairs; and each way up a person marked. */
function upsOf({ document, facts, worked }: SiteInput): WalkUp[] {
  const marked = (document.panels?.safety.waysUp ?? []).map((way) => ({
    on: way.on,
    at: way.at,
    door: false,
  }));
  const stairs = stairsOf(document, worked.edges, facts.clearPathM);
  const holder = stairs === null ? undefined : document.roofs[stairs.roof];
  if (stairs === null || holder === undefined) return marked;
  const onto = stairs.outside ? stairs.roof : standsOn(document, holder);
  const roof = onto === null ? undefined : document.roofs[onto];
  if (roof === undefined) return marked;
  const at = stairs.strip.reduce(
    (sum, p) => ({
      east: sum.east + p.east / stairs.strip.length,
      north: sum.north + p.north / stairs.strip.length,
    }),
    { east: 0, north: 0 },
  );
  return [{ on: roof.id, at, door: true }, ...marked];
}

/**
 * Each leg of the design's steel, on the roof its row stands on, with its bar in the maker's answer: a
 * walkway's count reads the legs, and the weight on a foot the bar, in the one order.
 */
export function steelLegsOn(
  document: StudioDocument,
  made: SteelMade | null,
): readonly { readonly leg: WalkLeg; readonly bar: number }[] {
  if (made === null) return [];
  const onOf = new Map((document.panels?.rows ?? []).map((row) => [row.id, row.on]));
  return made.rows.flatMap((row) => {
    const on = row.rows.map((id) => onOf.get(id)).find((one) => one !== undefined);
    if (on === undefined) return [];
    return legsOf(made, row).map((leg) => ({
      leg: { on, at: { east: leg.base[0], north: leg.base[1] }, topM: leg.top[2] - leg.floor[2] },
      bar: leg.bar,
    }));
  });
}

/**
 * The kilos each raised walkway puts on the legs that carry it, by the leg's bar: its own weight shared
 * by its carriers, as its count says, added on those legs' feet.
 */
export function walkLoadsOf(
  walks: readonly SteelWalk[],
  counts: ReadonlyMap<WalkId, WalkCount>,
  document: StudioDocument,
  made: SteelMade | null,
): ReadonlyMap<number, number> {
  const loads = new Map<number, number>();
  const legs = steelLegsOn(document, made);
  const all = legs.map((one) => one.leg);
  for (const walk of walks) {
    const kg = counts.get(walk.id)?.legKg ?? null;
    if (kg === null) continue;
    for (const i of walkCarriersOf(walk, all)) {
      const bar = legs[i]?.bar;
      if (bar !== undefined) loads.set(bar, (loads.get(bar) ?? 0) + kg);
    }
  }
  return loads;
}

interface SiteInput {
  readonly document: StudioDocument;
  readonly facts: RoofFacts;
  readonly worked: RoofsWorked;
  readonly made: SteelMade | null;
  readonly edgeStrip: EdgeStripRule | null;
  readonly tallLowM: WalkwayBuild['tallLowM'];
}

export function walkSiteOf(input: SiteInput): WalkSite {
  const { document } = input;
  const sites = steelSiteOf(document, input.facts, document.steel).roofs;
  const guards: WalkGuard[] = (document.panels?.safety.lines ?? []).map((line) => ({
    id: line.id,
    on: line.on,
    kind: line.kind === 'lifeline' ? 'lifeline' : 'rail',
    from: line.from,
    to: line.to,
  }));
  return {
    roofs: roofsOf(input, sites),
    rows: rowsOf(input),
    things: thingsOf(document, sites),
    ups: upsOf(input),
    legs: steelLegsOn(document, input.made).map((one) => one.leg),
    guards,
  };
}

/** The roof floor's height at a point: on the roof's sloped face where it lies on one, else its top. */
export function floorUpAt(scene: RoofScene, roof: number, at: GroundPoint): number {
  for (const face of scene.faces) {
    if (face.roof !== roof || !pointInside(at, face.corners)) continue;
    const [a, b, c] = face.corners;
    if (a === undefined || b === undefined || c === undefined) continue;
    // The face is flat in itself: its plane through three corners gives the height anywhere on it.
    const u = { e: b.east - a.east, n: b.north - a.north, z: b.up - a.up };
    const v = { e: c.east - a.east, n: c.north - a.north, z: c.up - a.up };
    const normal = { e: u.n * v.z - u.z * v.n, n: u.z * v.e - u.e * v.z, z: u.e * v.n - u.n * v.e };
    if (Math.abs(normal.z) < 1e-9) continue;
    return a.up - (normal.e * (at.east - a.east) + normal.n * (at.north - a.north)) / normal.z;
  }
  return scene.levels[roof]?.topM ?? 0;
}
