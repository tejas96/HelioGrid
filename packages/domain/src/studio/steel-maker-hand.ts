import type {
  BraceWay,
  LegEnd,
  PartId,
  SteelBolt,
  SteelFoot,
  SteelFrame,
  SteelHand,
  SteelJoint,
  SteelOnLine,
  SteelPart,
  SteelSize,
} from './steel';

/**
 * What a person changed on a row by hand (`SteelHand`), as the maker asks it: the size, the foot and
 * the bolt of one part, and whether a brace stands. The most particular change wins — this end of
 * this line, then this line, then the whole row — and with none the frame's own.
 */

/** Where a part stands: its line by id (`null` while the row's lines are not written down), its end. */
export interface PartPlace {
  readonly line: PartId | null;
  readonly end?: LegEnd;
  readonly mid?: number;
}

const ROW: PartPlace = { line: null };

/** How well a change names a place: −1 for another place, more for a nearer match. */
function fitOf(on: SteelOnLine, place: PartPlace): number {
  if (on.line === undefined) return 0;
  if (on.line !== place.line) return -1;
  if (on.end === undefined) return 1;
  if (on.end !== place.end) return -1;
  return on.end === 'middle' && on.mid !== place.mid ? -1 : 2;
}

/** The change of a list that names a place best; `undefined` with none. */
function best<Item extends SteelOnLine>(list: readonly Item[] | undefined, place: PartPlace) {
  let found: Item | undefined;
  let score = -1;
  for (const item of list ?? []) {
    const own = fitOf(item, place);
    if (own > score) [found, score] = [item, own];
  }
  return found;
}

/** A part's section: a hand's, else the frame's (a beam has none in the frame). */
export function sizeFor(
  frame: SteelFrame,
  hand: SteelHand | null,
  part: SteelPart,
  place: PartPlace = ROW,
): SteelSize | null {
  const own = best(
    hand?.sizes?.filter((size) => size.part === part),
    place,
  );
  if (own !== undefined) return own.size;
  return part === 'beam' ? null : frame.parts[part];
}

/** A foot: a hand's, else the frame's. */
export const footFor = (frame: SteelFrame, hand: SteelHand | null, place: PartPlace): SteelFoot =>
  best(hand?.feet, place)?.foot ?? frame.foot;

/** A joint's bolt: a hand's, else the frame's. */
export function boltFor(
  frame: SteelFrame,
  hand: SteelHand | null,
  joint: SteelJoint,
  place: PartPlace = ROW,
): SteelBolt {
  const own = best(
    hand?.bolts?.filter((bolt) => bolt.joint === joint),
    place,
  );
  return own?.bolt ?? frame.bolts[joint];
}

/**
 * Whether a brace stands: the hand's word for it, where it gave one; else the maker's own rule
 * (`auto`). `none` and `every` say it for the whole row.
 */
export function braceStands(
  hand: SteelHand | null,
  line: PartId | null,
  way: BraceWay,
  auto: boolean,
): boolean {
  const braces = hand?.braces;
  if (braces === 'none') return false;
  if (braces === 'every') return true;
  const own = line === null ? undefined : braces?.find((one) => one.at === line && one.way === way);
  return own?.on ?? auto;
}

/** A row's wind shield: its own word, else its frame's (§7.1). */
export const shieldOn = (frame: SteelFrame, hand: SteelHand | null): boolean =>
  hand?.shield ?? frame.shield;
