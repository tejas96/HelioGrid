import type { RoofMaterial } from './roof-material';
import { panelsInZones } from './roof-zones';
import { dot3, placeOn, type SteelNote, type SteelPieces, UP } from './steel-maker';
import { cableSteel } from './steel-maker-cable';
import type { TableMade } from './steel-maker-frame';
import type { P2, SteelBand, SteelRoofSite, SteelRowAsk, SteelSite } from './steel-maker-input';
import { inRoofSteel } from './steel-maker-inroof';
import { raillessSteel } from './steel-maker-railless';
import type { RoofPlans } from './steel-maker-roof-plans';
import {
  oneLayerAlong,
  oneLayerUp,
  twoLayersAcross,
  twoLayersOnPurlins,
} from './steel-maker-roof-rails';
import type { RoofFoot, RoofRun } from './steel-maker-roof-run';
import type { RoofNone } from './steel-maker-roof-say';
import { shortRails } from './steel-maker-roof-short';
import { gridOf, onRoof, ribsOf, roofSideOf } from './steel-maker-roof-site';
import { BAR_PAST_M, isSideways, runsOf } from './steel-maker-run';

/**
 * A row that lies on a sloped roof (`T-M05-005`): its frame by the
 * roof's own feet — rails on hooks to the rafters, on hanger bolts, on seam clamps, on flashed feet,
 * two layers over a sheet's purlins, short rails across two ribs — or one of the four more frames:
 * rail-less brackets on the ribs, a cable frame, an in-roof kit. No bar crosses a ridge, a valley or
 * a hip: each side is made by itself. Curved roofs get short rails only, so no bar is bent.
 */

/** Each material's own foot under a rail; a material with none holds no rail. */
const FEET: Partial<Record<RoofMaterial, RoofFoot>> = {
  // Hanger bolt M12 in resin, into the concrete (under the tile).
  rcc: { spot: 'hanger', grid: null, screws: 0 },
  tiles_on_rcc: { spot: 'hanger', grid: null, screws: 0 },
  // Through the crown, into a solid board.
  country_tile: { spot: 'hanger', grid: null, screws: 0 },
  // A foot on each purlin; its fixing follows the purlin's kind.
  trapezoidal_sheet: { spot: 'roof_foot', grid: 'purlins', screws: 0 },
  corrugated_gi: { spot: 'hanger', grid: 'purlins', screws: 0 },
  puf_panel: { spot: 'hanger', grid: 'purlins', screws: 0 },
  fibre_cement: { spot: 'hanger', grid: 'purlins', screws: 0 },
  // No hole: a clamp on the seam.
  standing_seam: { spot: 'seam_clamp', grid: 'seams', screws: 0 },
  // A hook to the rafter, two screws in it, never the batten.
  stone_coated_metal_tile: { spot: 'hook', grid: 'rafters', screws: 2 },
  clay_tile: { spot: 'hook', grid: 'rafters', screws: 2 },
  concrete_tile: { spot: 'hook', grid: 'rafters', screws: 2 },
  slate: { spot: 'hook', grid: 'rafters', screws: 2 },
  // A flashed foot, a lag bolt in the rafter.
  wood_shake: { spot: 'flashing', grid: 'rafters', screws: 1 },
  asphalt_shingle: { spot: 'flashing', grid: 'rafters', screws: 1 },
  // Past 5° of slope: rails on posts, each one sealed by a roofer.
  membrane: { spot: 'roof_foot', grid: null, screws: 0 },
};

/**
 * A foot on a cold-formed purlin takes self-drilling screws, on an angle or a channel a J-hook bolt,
 * on wood a coach screw: how many each foot takes is ours, confirm.
 */
const PURLIN_SCREWS = { cold: 2, angle: 1, channel: 1, wood: 1 } as const;

/** Why a material holds no rail. */
function noneOf(material: RoofMaterial): RoofNone {
  if (material === 'ac_sheet') return 'asbestos';
  if (material === 'other') return 'what_like';
  if (material === 'glass' || material === 'skylight_polycarbonate' || material === 'thatch')
    return 'no_panels';
  return 'not_here';
}

const NOTHING = { lines: [], ids: [], spans: [], legs: 0 } as const;
const MM = 1_000;
const none = (notes: SteelNote[]): TableMade => ({ ...NOTHING, notes });

/** A mansard's or a gambrel's steep part: a side with an eave and a break above it. */
function steepShort(roof: SteelRoofSite, ask: SteelRowAsk, band: SteelBand): number | null {
  const face = ask.face;
  if (face === null || (roof.shape !== 'mansard' && roof.shape !== 'gambrel')) return null;
  if (!face.edges.includes('eave') || !face.edges.includes('break')) return null;
  const ups = face.corners.map((c) => c.up);
  const rise = Math.max(...ups) - Math.min(...ups);
  const side = ask.sides[0];
  const slope = side === undefined ? 1 : Math.max(1e-6, Math.abs(dot3(side.table.u, UP)));
  const real = rise / slope;
  const need = Math.min(band.size.alongM, band.size.upM) + 2 * BAR_PAST_M;
  return real < need ? real : null;
}

/** The asks the feet of a material wait on, and the grid they stand on where a person gave it. */
function gridFor(foot: RoofFoot, run: { side: ReturnType<typeof roofSideOf> }, notes: SteelNote[]) {
  const floor = run.side.floor;
  const ask = (fact: 'rafters' | 'ribs' | 'purlins') => {
    if (!notes.some((note) => note.kind === 'asks' && note.fact === fact))
      notes.push({ kind: 'asks', fact });
  };
  if (foot.grid === 'rafters') {
    const grid = gridOf(floor?.rafters);
    if (grid === null) ask('rafters');
    return grid;
  }
  if (foot.grid === 'seams') {
    const grid = ribsOf(run.side);
    if (grid === null) ask('ribs');
    return grid;
  }
  if (foot.grid === 'purlins') {
    const grid = gridOf(floor?.lowBars);
    if (grid === null) ask('purlins');
    return grid;
  }
  return null;
}

/** A foot on a sheet's purlin takes the fixing of the purlin's kind; not known, none is counted. */
function footOn(
  material: RoofMaterial,
  foot: RoofFoot,
  run: { side: ReturnType<typeof roofSideOf> },
  notes: SteelNote[],
): RoofFoot {
  if (material !== 'trapezoidal_sheet') return foot;
  const kind = run.side.floor?.purlin?.kind;
  if (kind === undefined) {
    notes.push({ kind: 'asks', fact: 'purlin_kind' });
    return foot;
  }
  return { ...foot, screws: PURLIN_SCREWS[kind] };
}

/** How many of a table's panels stand in the edge strip, seen from above. */
function stripNote(run: RoofRun): SteelNote | null {
  const { side, band, table } = run;
  if (side.zones === null) return null;
  const quads: P2[][] = [];
  for (const cell of band.filled) {
    const [k, p] = [Math.floor(cell / band.across), cell % band.across];
    const x = band.x + p * (band.size.alongM + band.gapM);
    const s = band.s + k * (band.size.upM + band.gapM);
    quads.push(
      [
        [x, s],
        [x + band.size.alongM, s],
        [x + band.size.alongM, s + band.size.upM],
        [x, s + band.size.upM],
      ].map(([a, b]): P2 => {
        const q = placeOn(table, a as number, b as number, 0);
        return [q[0], q[1]];
      }),
    );
  }
  return {
    kind: 'edge_strip',
    widthM: side.zones.widthM,
    panels: panelsInZones(side.zones, quads),
  };
}

/** The rails of one stretch of a table, in the layout its panels and its roof's feet ask. */
function railsOf(run: RoofRun, shortOnly: boolean, curved: boolean) {
  if (shortOnly) return shortRails(run, curved);
  const sideways = isSideways(run.band);
  if (run.foot.grid === 'purlins') return sideways ? oneLayerUp(run) : twoLayersOnPurlins(run);
  if (run.foot.grid === null) return sideways ? oneLayerUp(run) : oneLayerAlong(run);
  return sideways ? twoLayersAcross(run) : oneLayerAlong(run);
}

/** Two earth points a table, at its first and its last panel on the roof: the rails carry the earth. */
function earths(pieces: SteelPieces, ask: SteelRowAsk, band: SteelBand, x0: number, x1: number) {
  const side = ask.sides[0];
  if (side === undefined) return;
  for (const x of [x0, x1]) pieces.spot('earth', onRoof(side.table, ask.lowM, x, band.s), UP, UP);
}

/** A run of bars past the longest before a heat gap: offered as two rows, split at its middle panel gap. */
function longRun(ask: SteelRowAsk, band: SteelBand, x0: number, x1: number, notes: SteelNote[]) {
  if (x1 - x0 <= ask.frame.runM.metres) return;
  const pitch = band.size.alongM + band.gapM;
  notes.push({
    kind: 'run_long',
    at: band.x + Math.round((x0 + x1) / 2 / pitch) * pitch - band.gapM / 2,
  });
}

/** Why a row gets no rails on its roof yet: no foot on its material, no rail size, asbestos not ruled out. */
function railWaits(ask: SteelRowAsk, roof: SteelRoofSite): SteelNote | null {
  if (FEET[roof.material] === undefined)
    return { kind: 'no_frame', why: noneOf(roof.material), material: roof.material };
  if (ask.frame.parts.rail === null) return { kind: 'no_size', part: 'rail' };
  if (roof.material === 'fibre_cement' && roof.floors.every((floor) => floor.asbestos !== 'no'))
    return { kind: 'asks', fact: 'asbestos' };
  return null;
}

/** The rail maker's spacing of a frame: its own, else the rule's hook or rail-foot spacing. */
function spacingOf(ask: SteelRowAsk, foot: RoofFoot) {
  const { frame } = ask;
  const start = foot.grid === 'rafters' ? frame.rules.hookM : frame.rules.railFootM;
  return { every: frame.rail?.everyM.metres ?? start, edge: frame.rail?.edgeM?.metres ?? null };
}

type RunBase = Omit<RoofRun, 'band' | 'x0' | 'x1'>;

/** What every stretch of a row's rails reads: the roof's foot and grids, the spacing, the bar. */
function runBase(
  pieces: SteelPieces,
  site: SteelSite,
  ask: SteelRowAsk,
  roof: SteelRoofSite,
  shortOnly: boolean,
): RunBase | null {
  const own = FEET[roof.material];
  const rail = ask.frame.parts.rail;
  const table = ask.sides[0]?.table;
  if (own === undefined || rail === null || table === undefined) return null;
  const notes: SteelNote[] = [];
  const { frame } = ask;
  const side = roofSideOf(roof, ask, site.edgeStrip);
  const face = ask.face && {
    ring: ask.face.corners.map((c): P2 => [c.east, c.north]),
    edges: ask.face.edges,
  };
  return {
    pieces,
    ask,
    table,
    side,
    rail,
    spacing: spacingOf(ask, own),
    footM: frame.rules.railFootM,
    barM: Math.min(frame.barM.metres - frame.rules.sawRestMm / MM, site.carryM ?? Infinity),
    foot: shortOnly ? own : footOn(roof.material, own, { side }, notes),
    grid: shortOnly ? null : gridFor(own, { side }, notes),
    ribs: ribsOf(side),
    face,
    notes,
  };
}

/** One band's rails, stretch by stretch; a mansard's or gambrel's steep part too short gets none. */
function bandRails(base: RunBase, roof: SteelRoofSite, band: SteelBand, shortOnly: boolean) {
  const steep = steepShort(roof, base.ask, band);
  if (steep !== null) {
    base.notes.push({ kind: 'steep_short', m: steep });
    return;
  }
  runsOf([band]).forEach((one, k) => {
    const run: RoofRun = { ...base, band, x0: one.x0, x1: one.x1 };
    railsOf(run, shortOnly, roof.shape === 'curved');
    earths(base.pieces, base.ask, band, one.x0, one.x1);
    longRun(base.ask, band, one.x0, one.x1, base.notes);
    const strip = k === 0 ? stripNote(run) : null;
    if (strip !== null) base.notes.push(strip);
  });
}

/** The rails, short rails or roof feet of a row on a sloped roof. */
function railSteel(pieces: SteelPieces, site: SteelSite, ask: SteelRowAsk, roof: SteelRoofSite) {
  const waits = railWaits(ask, roof);
  if (waits !== null) return none([waits]);
  const shortOnly = roof.shape === 'curved' || ask.frame.ready === 'short_rail';
  const base = runBase(pieces, site, ask, roof, shortOnly);
  if (base === null) return none([]);
  if (roof.shape === 'curved')
    base.notes.unshift({ kind: 'engineer', why: roof.material === 'rcc' ? 'vault' : 'curved' });
  for (const band of ask.sides[0]?.bands ?? []) bandRails(base, roof, band, shortOnly);
  return none(base.notes);
}

/** The frame of a row that lies on its roof, by the frame a person chose. */
export function roofSteel(
  pieces: SteelPieces,
  site: SteelSite,
  ask: SteelRowAsk,
  plans: RoofPlans,
): TableMade {
  const roof = site.roofs[ask.roof];
  if (roof === undefined) return none([]);
  if (roof.shape === 'dome')
    return none([{ kind: 'no_frame', why: 'no_panels', material: roof.material }]);
  switch (ask.frame.ready) {
    case 'railless':
      return raillessSteel(pieces, site, ask, roof);
    case 'cable':
      return cableSteel(pieces, ask, roof, plans.cables);
    case 'in_roof':
      return inRoofSteel(pieces, ask, roof, plans.openBlocks);
    default:
      return railSteel(pieces, site, ask, roof);
  }
}
