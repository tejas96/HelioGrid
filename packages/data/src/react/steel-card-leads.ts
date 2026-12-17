import {
  type CardFrame,
  type CardLine,
  frameOnLegs,
  type StudioDocument,
  type StudioSteel,
  steelSame,
} from '@heliogrid/domain';
import type { SteelKey } from './steel-card-keys';
import type { CardOwn } from './steel-card-owns';
import type { SteelLead } from './steel-change-view';
import { steelChosen } from './use-steel-made';

/**
 * The card over steel that stands (`T-M05-005`, `M18`): it opens on *As now*, the steel as it is, and
 * offers *Fewer legs* beside it; a tile whose steel is one of those two stands once, as that lead. Pure:
 * the card's hook hands it the steels it made.
 */

/**
 * Over steel that stands, each line's frame as it is now — the kind its rows stand on, where the line
 * still offers it — then the frames a person picked: the card never moves a line nobody touched to
 * another frame.
 */
export function picksOver(
  document: StudioDocument,
  lines: readonly CardLine[],
  picks: Readonly<Record<string, CardFrame>>,
): Readonly<Record<string, CardFrame>> {
  const steel = document.steel;
  if (steel === undefined || !steelChosen(document)) return picks;
  const kindOf = new Map(steel.frames.map((frame) => [frame.id, frame.ready]));
  const onRow = new Map(steel.rows.map((row) => [row.row, kindOf.get(row.frame)]));
  const nows = lines.flatMap((line): [string, CardFrame][] => {
    const kinds = line.rows.map((row) => onRow.get(row));
    const now = line.offers.find((offer) => offer.off === null && kinds.includes(offer.ready));
    return now === undefined ? [] : [[line.key, now.ready]];
  });
  return nows.length === 0 ? picks : { ...Object.fromEntries(nows), ...picks };
}

/** *As now*: steel stands, and the card that changes it has no pick, no company frame and no spacing. */
export const asNowOf = (
  document: StudioDocument,
  spanM: number | null,
  picks: Readonly<Record<string, CardFrame>>,
  owned: readonly CardOwn[],
): boolean =>
  steelChosen(document) && spanM === null && owned.length === 0 && Object.keys(picks).length === 0;

/**
 * Over steel that stands, the card's two leads: which of *As now* and *Fewer legs* the yes writes, the
 * spacing *Fewer legs* stands at, and the tiles whose steel is one of them, so no steel shows twice.
 */
export interface CardLeads {
  /** The lead whose steel the yes writes; `null`: a frame's own tile is picked. */
  readonly lead: SteelLead | null;
  /** The legs apart at most of *Fewer legs*; `null` where the steel stands on no legs. */
  readonly fewerM: number | null;
  /** *Fewer legs* is the steel as it stands: the most before a sag rod moves no leg. */
  readonly fewerSame: boolean;
  /** The steel keys of tiles that are *As now* or *Fewer legs* again: each shows once, as that lead. */
  readonly repeats: ReadonlySet<SteelKey>;
}

/** What the card made, as the leads read it. */
interface LeadsInput {
  readonly document: StudioDocument;
  readonly lines: readonly CardLine[];
  /** The card's legs apart at most; `null`: each frame's own. */
  readonly spanM: number | null;
  /** The most before a sag rod: the market's walk-under spacing. */
  readonly mostM: number;
  /** No frame and no company frame picked. */
  readonly bare: boolean;
  /** What the yes writes, and the picks together. */
  readonly picked: StudioSteel | null;
  readonly together: StudioSteel | null;
  /** Each frame's tile and company frame's tile, by its steel key. */
  readonly tiles: ReadonlyMap<SteelKey, StudioSteel>;
  /** Each line on the frame given, its legs at most `metres` apart. */
  readonly respaced: (
    metres: number,
    picks: Readonly<Record<string, CardFrame>>,
  ) => StudioSteel | null;
}

/** Two steels the yes would write alike; neither is there: not alike. */
const alike = (steel: StudioSteel | null, like: StudioSteel | null): boolean =>
  steel !== null && like !== null && steelSame(steel, like);

/**
 * *Fewer legs*: each line on its frame now, its legs at the card's spacing where one is set, else at the
 * most before a sag rod; with no pick and a spacing set it is the picks together. None where the steel
 * stands on no legs.
 */
function fewerOf(input: LeadsInput) {
  const nows = picksOver(input.document, input.lines, {});
  if (!Object.values(nows).some(frameOnLegs)) return { metres: null, steel: null };
  const metres = input.spanM ?? input.mostM;
  const steel = input.bare && input.spanM !== null ? input.together : input.respaced(metres, nows);
  return { metres, steel };
}

/**
 * A steel's rows on one line of the card alone: a line among several shows and compares its own rows,
 * never the whole steel. No line: the steel whole.
 */
export function steelOnLine(steel: StudioSteel, line: CardLine | null): StudioSteel {
  if (line === null) return steel;
  const rows = new Set(line.rows);
  return { ...steel, rows: steel.rows.filter((row) => rows.has(row.row)) };
}

/**
 * The tiles whose steel is the steel as it stands, or *Fewer legs* — on a card of several lines, each
 * tile against the rows of its own line, which are all a tile holds.
 */
function repeatsOf(
  tiles: ReadonlyMap<SteelKey, StudioSteel>,
  lines: readonly CardLine[],
  now: StudioSteel,
  fewer: StudioSteel | null,
): ReadonlySet<SteelKey> {
  const repeats = new Set<SteelKey>();
  for (const [key, steel] of tiles) {
    const line =
      lines.length > 1
        ? (lines.find((one) => steel.rows.some((row) => one.rows.includes(row.row))) ?? null)
        : null;
    const again = fewer !== null && alike(steel, steelOnLine(fewer, line));
    if (alike(steel, steelOnLine(now, line)) || again) repeats.add(key);
  }
  return repeats;
}

/** The leads, and *Fewer legs*'s own steel for the maker; `null` on the first card. */
export function leadsOf(
  input: LeadsInput,
): (CardLeads & { readonly fewer: StudioSteel | null }) | null {
  const now = steelChosen(input.document) ? input.document.steel : undefined;
  if (now === undefined) return null;
  const fewer = fewerOf(input);
  const lead = alike(input.picked, now) ? 'now' : alike(input.picked, fewer.steel) ? 'fewer' : null;
  return {
    lead,
    fewerM: fewer.metres,
    fewer: fewer.steel,
    fewerSame: alike(fewer.steel, now),
    repeats: repeatsOf(input.tiles, input.lines, now, fewer.steel),
  };
}
