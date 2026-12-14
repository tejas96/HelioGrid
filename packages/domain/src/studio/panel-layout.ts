import type { GroundPoint } from './ground';
import { type PanelSize, panelSizeOf, type RowGround, rowLayOf } from './panel-rows';
import { rowsWithout } from './panel-rows-cut';
import type { PanelFacts, PanelRow } from './panels';

/**
 * A layout offered, as plain values the page holds (`T-M05-004`): every panel that fits, the order
 * they come in, what the first so many make together, and what was found on each roof. The kernel
 * works it out (`panelLayoutOf`); the page reads it for any number of panels without asking again.
 */

/** How a flat roof's rows lie; a side of a sloped roof has no choice. */
export const PANEL_LIES = ['house', 'east_west', 'sun', 'block'] as const;
export type PanelLie = (typeof PANEL_LIES)[number];

/** The holds this studio knows, as a design stores them. */
export const PANEL_HOLDS = ['blocks', 'bolted', 'walk_under', 'weights', 'flat_on'] as const;
export type KnownHold = (typeof PANEL_HOLDS)[number];

/** Why a roof holds no panel at all. */
export type RoofTakesNone =
  /** Its material holds none: glass, polycarbonate, thatch. */
  | 'material'
  /** No flat place: a dome. */
  | 'shape'
  /** No wall stops a fall from it: a stair room's top, until a person puts panels there. */
  | 'no_wall';

/** Why not one panel fits on a roof that could hold them. */
export interface RoofTight {
  /**
   * The edge gap leaves too narrow a strip; the things and the ways on it leave no place; or every
   * place is too shady, and a person may still use those.
   */
  readonly why: 'edge' | 'things' | 'shade';
  readonly gapM: number;
  /** The widest strip the edge gap leaves, and the panel's short side. */
  readonly leftM: number;
  readonly needM: number;
}

/** One side of a sloped roof. */
export interface RoofOfferSide {
  readonly side: number;
  /** A point inside it, which names it in a design. */
  readonly at: GroundPoint;
  readonly slopeDeg: number;
  readonly facingDeg: number;
  /** What its direction and slope make of the best plane's year, 0 to 1. */
  readonly share: number;
  readonly fits: number;
  readonly off: boolean;
}

/** What the layout of one roof found on it. */
export interface RoofOffer {
  readonly on: string;
  readonly none: RoofTakesNone | null;
  readonly hold: KnownHold | null;
  /** A flat roof's is empty. */
  readonly sides: readonly RoofOfferSide[];
  readonly tight: RoofTight | null;
  /** No stairs, no hatch, and no place a person showed: nobody knows where people come up. */
  readonly noWayUp: boolean;
  /** An edge with nothing that stops a fall. */
  readonly openEdge: boolean;
  /** A wall at the edge that stands by the studio's own first guess: nobody confirmed it. */
  readonly wallUnchecked: boolean;
  /** Panels that could not be reached even after the way was opened. */
  readonly shut: number;
}

/** A piece of floor a person gets to, in ground metres. */
export interface WalkedStrip {
  readonly west: number;
  readonly east: number;
  readonly south: number;
  readonly north: number;
}

/** The way on one flat roof, from where people come up. */
export interface RoofWay {
  readonly on: string;
  readonly noWayUp: boolean;
  readonly strips: readonly WalkedStrip[];
  /** The panels nobody can reach: each by its row and its place there. */
  readonly shut: readonly { readonly row: string; readonly cell: number }[];
  /** The things nobody can reach, by id. */
  readonly shutThings: readonly string[];
  /** The rows moved apart until a person reaches everything; `null` where the roof has no room for it. */
  readonly apart: readonly PanelRow[] | null;
  /** The fewest panels whose going opens the way; none where nothing is shut, or none would open it. */
  readonly takes: readonly { readonly row: string; readonly cell: number }[];
}

/** A row before it has a name. */
export type RowDraft = Omit<PanelRow, 'id'>;

export interface PanelLayout {
  readonly rows: readonly RowDraft[];
  /** The surface each row stands on, by its place in `rows`. */
  readonly grounds: readonly RowGround[];
  /** Every panel, the first to be placed first: its row's place in `rows`, and its place in the row. */
  readonly order: readonly PickedPanel[];
  /** What the first 0, 1, 2… panels make together, each as a share of one in full sun on the best plane. */
  readonly worthAfter: readonly number[];
  /** The least sun one of its panels gets, its tilt left out, 0 to 1; 1 with no panel. */
  readonly leastSun: number;
  readonly roofs: readonly RoofOffer[];
  /** How many of the first panels stand already, on rows that stay whole. */
  readonly kept?: number;
}

/** One panel of a layout: its row's place in the list, and its place in the row. */
export interface PickedPanel {
  readonly row: number;
  readonly cell: number;
}

/** A frame that gives up a panel keeps two. */
const GIVES_FROM = 3;

/**
 * The frame that gives a panel up where the first `count` would leave one panel alone on a frame of
 * its own, as the place of that panel in the order; `null` where none does. Nobody builds a frame for
 * one panel: the last frame starts with two, and the one before it has its last back with the next.
 */
export function givenAt(order: readonly PickedPanel[], count: number): number | null {
  const [before, last, next] = [order[count - 2], order[count - 1], order[count]];
  if (last === undefined || next?.row !== last.row || before === undefined) return null;
  if (before.row === last.row) return null;
  return order[count - 1 - GIVES_FROM]?.row === before.row ? count - 2 : null;
}

/** The first `count` panels of an order, never one alone on a frame where a frame can spare one. */
export function firstPanels(
  order: readonly PickedPanel[],
  count: number,
  /** The first so many stay where they are: none of them is given up. */
  kept = 0,
): readonly PickedPanel[] {
  const given = givenAt(order, count);
  return given === null || given < kept
    ? order.slice(0, count)
    : order.slice(0, count + 1).filter((_, i) => i !== given);
}

const NO_SIZE: PanelSize = { alongM: 1, upM: 1 };

/** The first `count` panels of a layout as the rows a design saves: a table half taken is cut to fit. */
export function rowsOffered(
  layout: PanelLayout,
  count: number,
  spec: Pick<PanelFacts, 'lengthMm' | 'widthMm'>,
): readonly RowDraft[] {
  const picked = new Set(firstPanels(layout.order, count, layout.kept));
  const later = new Map<number, Set<number>>();
  for (const panel of layout.order) {
    if (!picked.has(panel))
      later.set(panel.row, (later.get(panel.row) ?? new Set()).add(panel.cell));
  }
  const first = new Set([...picked].map(({ row }) => row));
  return layout.rows.flatMap((row, i) => {
    if (!first.has(i)) return [];
    const taken = later.get(i);
    if (taken === undefined) return [row];
    const lay = rowLayOf(row, panelSizeOf(spec, row.way) ?? NO_SIZE, layout.grounds[i]);
    return rowsWithout(row, lay, taken, 1);
  });
}

/** The roofs the first `count` panels stand on. */
export function roofsOffered(layout: PanelLayout, count: number): ReadonlySet<string> {
  return new Set(layout.order.slice(0, count).flatMap(({ row }) => layout.rows[row]?.on ?? []));
}
