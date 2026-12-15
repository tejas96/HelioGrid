import type { SteelSize } from './steel';
import {
  flat3,
  legEndCode,
  minus3,
  placeOn,
  plus3,
  type SteelPieces,
  type SteelTable,
  sizeH,
  times3,
  UP,
  type V3,
} from './steel-maker';
import { jointClamp } from './steel-maker-bars';
import type { TableMade } from './steel-maker-frame';
import { sizeFor } from './steel-maker-hand';
import {
  floorAt,
  type SteelBand,
  type SteelRoofSite,
  type SteelRowAsk,
  type SteelSite,
} from './steel-maker-input';
import { runsOf } from './steel-maker-run';

/**
 * A low frame held by weight (`T-M05-005`, §7.1 "Low weights", decision 1): a base rail under each
 * joint between panels on rubber mats, a short front post, a back post, a rail up the tilt. On a frame
 * held only by weight the number of blocks is the wind check, so the maker never counts or places
 * them: they come from the frame maker's table or the engineer (`frame.ballast`), and Parts says so.
 */

/** The posts stand this share of a panel in from its low and its high edge. */
const POST_IN_SHARE = 0.08;
/** The base rail reaches this far in front of the front post and behind the back one. */
const BASE_FRONT_M = 0.1;
const BASE_BACK_M = 0.15;
/** The base rail lies this far over the floor (its mat), and a post starts this far up. */
const BASE_UP_M = 0.03;
const POST_UP_M = 0.05;
const MAT_UP_M = 0.005;
/** The rail up the tilt passes each post by this much. */
const RAIL_PAST_M = 0.1;
/** A base rail at the row's end stands this far inside its last panel. */
const END_IN_M = 0.05;
/** Mats lie at these shares of the base rail; clamps hold each panel at these shares of its length. */
const MATS_AT = [0.12, 0.88];
const CLAMPS_AT = [0.22, 0.78];

const pitchOf = (band: SteelBand) => band.size.alongM + band.gapM;
const lerp = (a: V3, b: V3, t: number): V3 => plus3(times3(a, 1 - t), times3(b, t));

/** The clamps of one joint between panels, on its rail up the tilt. */
function jointClamps(pieces: SteelPieces, table: SteelTable, band: SteelBand, j: number) {
  const filled = (p: number, k: number) =>
    p >= 0 && p < band.across && band.filled.has(k * band.across + p);
  for (let k = 0; k < band.tiers; k++) {
    for (const q of CLAMPS_AT) {
      const s = band.s + k * (band.size.upM + band.gapM) + band.size.upM * q;
      const at = (offset: number) => placeOn(table, band.x + j * pitchOf(band) + offset, s, 0);
      const places = { l: filled(j - 1, k), r: filled(j, k), gap: band.gapM };
      jointClamp(pieces, places, at, table.n, table.a);
    }
  }
}

/** The sections of a weights frame: its base rail, its posts, its rail up the tilt. */
interface LowSizes {
  readonly rail: SteelSize;
  readonly post: SteelSize;
  readonly up: SteelSize;
}

/** One joint between panels: its base rail on two mats, its two posts, its rail up the tilt, its clamps. */
function joint(
  pieces: SteelPieces,
  low: {
    readonly table: SteelTable;
    readonly roof: SteelRoofSite | undefined;
    readonly sizes: LowSizes;
  },
  band: SteelBand,
  at: { readonly x: number; readonly j: number; readonly line: number },
) {
  const { table, roof, sizes } = low;
  const h = sizeH(sizes.rail);
  const deep = band.tiers * (band.size.upM + band.gapM) - band.gapM;
  const [sF, sB] = [
    band.s + band.size.upM * POST_IN_SHARE,
    band.s + deep - band.size.upM * POST_IN_SHARE,
  ];
  const onFloor = (q: V3, lift: number): V3 => [
    q[0],
    q[1],
    floorAt(roof, table.deck, q[0], q[1]) + lift,
  ];
  const away = flat3(table.u);
  const { x, line } = at;
  const [front, back] = [placeOn(table, x, sF, -h / 2), placeOn(table, x, sB, -h / 2)];
  const a = onFloor(minus3(front, times3(away, BASE_FRONT_M)), BASE_UP_M);
  const b = onFloor(plus3(back, times3(away, BASE_BACK_M)), BASE_UP_M);
  pieces.bar('base', sizes.rail, a, b, UP, line);
  pieces.bar(
    'leg',
    sizes.post,
    onFloor(front, POST_UP_M),
    front,
    table.a,
    line,
    legEndCode('front'),
  );
  pieces.bar('leg', sizes.post, onFloor(back, POST_UP_M), back, table.a, line, legEndCode('back'));
  const rail = [
    placeOn(table, x, sF - RAIL_PAST_M, -h / 2),
    placeOn(table, x, sB + RAIL_PAST_M, -h / 2),
  ] as const;
  pieces.bar('rafter', sizes.up, rail[0], rail[1], table.n, line);
  for (const t of MATS_AT) pieces.spot('mat', onFloor(lerp(a, b, t), MAT_UP_M), UP, away, { line });
  jointClamps(pieces, table, band, at.j);
}

/** A weights frame's steel for one table. */
export function lowSteel(pieces: SteelPieces, site: SteelSite, ask: SteelRowAsk): TableMade {
  const { frame, hand } = ask;
  const rail = sizeFor(frame, hand, 'rail');
  const post = sizeFor(frame, hand, 'leg') ?? rail;
  const up = sizeFor(frame, hand, 'rafter') ?? rail;
  const side = ask.sides[0];
  if (rail === null || post === null || up === null || side === undefined) {
    return { lines: [], ids: [], spans: [], legs: 0, notes: [{ kind: 'no_size', part: 'rail' }] };
  }
  const low = { table: side.table, roof: site.roofs[ask.roof], sizes: { rail, post, up } };
  const lines: number[] = [];
  const spans: number[] = [];
  for (const band of side.bands) {
    for (const run of runsOf([band])) {
      const first = Math.round((run.x0 - band.x) / pitchOf(band));
      const last = Math.round((run.x1 + band.gapM - band.x) / pitchOf(band));
      for (let j = first; j <= last; j++) {
        const x = Math.max(
          run.x0 + END_IN_M,
          Math.min(run.x1 - END_IN_M, band.x + j * pitchOf(band) - band.gapM / 2),
        );
        joint(pieces, low, band, { x, j, line: lines.length });
        const prev = lines.at(-1);
        if (prev !== undefined && j > first) spans.push(x - prev);
        lines.push(x);
      }
    }
  }
  return { lines, ids: lines.map(() => null), spans, legs: 2 * lines.length, notes: [] };
}
