import { type CardFrame, type CardLine, lineBlocked, lineStartOf } from '@heliogrid/domain';
import type { SteelLead } from './steel-change-view';

/**
 * The names of the card's steels and each line's frame now (`T-M05-005`): what the card, its tiles, the
 * card's hook and the card that changes the steel all read, so each says it one way.
 */

/** The design's own steel, as it stands. */
export const STANDING = 'steel' as const;
/** The steel of every line's pick together: what the 3D draws and the notes speak of. */
export const PICKED = 'picked' as const;
/** Over steel that stands, the steel as it is with its legs moved apart (*Fewer legs*, `M18`). */
export const FEWER = 'fewer' as const;

/**
 * A steel the step asks for: the design's own (`STANDING`), the card's picks together (`PICKED`),
 * *Fewer legs* (`FEWER`), one ready frame of one line (`tileKey`) or one company frame of one line
 * (`ownKey`).
 */
export type SteelKey =
  | typeof STANDING
  | typeof PICKED
  | typeof FEWER
  | `${string}#${CardFrame}`
  | `${string}#own:${string}`;

/** The steel of one frame on one line: its tile's numbers. */
export const tileKey = (line: string, ready: CardFrame): SteelKey => `${line}#${ready}`;

/** A lead of the card (*As now*, *Fewer legs*) as weighed on one line: never the steel key `fewer`. */
export type SteelLeadKey = `${string}@${SteelLead}`;
export const leadKeyOf = (line: string, lead: SteelLead): SteelLeadKey => `${line}@${lead}`;

/** What the Lightest tag stands on: a frame's tile or a lead, each of the line it was weighed on. */
export type SteelLightest = SteelKey | SteelLeadKey;

/** A line's frame now: the person's pick where the line still offers it, else its start. */
export function linePickOf(
  line: CardLine,
  picks: Readonly<Record<string, CardFrame>>,
): CardFrame | null {
  const pick = picks[line.key];
  const open = line.offers.some((offer) => offer.ready === pick && offer.off === null);
  return open && pick !== undefined ? pick : lineStartOf(line);
}

/** The lines that take steel with the yes: a roof with no word of its own and no blocking question. */
export const linesTaking = (lines: readonly CardLine[]): readonly CardLine[] =>
  lines.filter((line) => line.none === null && !lineBlocked(line) && line.offers.length > 0);

/** The line a person opened among several: its tiles weigh its own rows; `null` with one line or none. */
export const openAmongOf = (lines: readonly CardLine[], open: string | null): CardLine | null =>
  lines.length > 1 ? (lines.find((line) => line.key === open) ?? null) : null;
