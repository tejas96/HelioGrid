import type { SteelBolt, SteelFrame, SteelJoint } from './steel';
import { boltKey, type Tally } from './steel-list-feet';
import {
  barKindOf,
  type SteelMade,
  type SteelRowMade,
  type SteelSpotKind,
  spotBoltKey,
  spotKindOf,
} from './steel-maker';
import { boltFor } from './steel-maker-hand';
import type { SteelRowAsk } from './steel-maker-input';
import { placeOf } from './steel-maker-run';
import type { SteelBarKind } from './steel-parts';

/**
 * The bolts of the parts list (`T-M05-005`): each small part's own bolt — a person's, where they set
 * one for its place — else its frame's for the joint; each brace's by its line.
 */

/** The joint whose bolts hold each small part, and how many of its bolt one part takes. */
const SPOT_JOINTS: Readonly<
  Partial<Record<SteelSpotKind, { joint: SteelJoint; each: (bolt: SteelBolt) => number }>>
> = {
  cleat: { joint: 'rafter_purlin', each: (bolt) => bolt.n },
  mid: { joint: 'clamp', each: (bolt) => bolt.n },
  end: { joint: 'clamp', each: (bolt) => bolt.n },
  splice: { joint: 'bar_join', each: (bolt) => bolt.n },
  // One spot is one bolt through a panel's hole, or one bolt of leg to rafter: a leg's cleat plate
  // takes the joint's `n` through the leg and `n` through the rafter, one spot each.
  panel_bolt: { joint: 'panel_bolt', each: () => 1 },
  bolt: { joint: 'leg_rafter', each: () => 1 },
};
/** A brace is bolted at both its ends. */
const BRACES: readonly SteelBarKind[] = ['brace', 'cross', 'knee'];
/** More than there are kinds of small part: a part's kind and its bolt make one number. */
const KINDS = 64;

type Bolts = Tally<{ bolt: SteelBolt; joint: SteelJoint }>;

/** A table's frame, and its ask for a person's bolts. */
interface Table {
  readonly frame: SteelFrame;
  readonly ask: SteelRowAsk | undefined;
}

/** The bolts of a table's small parts, counted by each part's kind and its own bolt first. */
function spotBolts(made: SteelMade, row: SteelRowMade, { frame }: Table, bolts: Bolts) {
  const spots = new Map<number, number>();
  for (let i = row.spots[0]; i < row.spots[1]; i++) {
    const key = spotBoltKey(made.spots, i) * KINDS + (made.spots.kind[i] as number);
    spots.set(key, (spots.get(key) ?? 0) + 1);
  }
  for (const [key, n] of spots) {
    const kind = spotKindOf(key % KINDS);
    const joint = kind === null ? undefined : SPOT_JOINTS[kind];
    if (joint === undefined) continue;
    const bolt = made.bolts[Math.floor(key / KINDS)] ?? frame.bolts[joint.joint];
    bolts.add(boltKey(bolt, joint.joint), { bolt, joint: joint.joint }, n * joint.each(bolt));
  }
}

/** The bolts of a table's braces, by the line each stands on. */
function braceBolts(made: SteelMade, row: SteelRowMade, { frame, ask }: Table, bolts: Bolts) {
  const lines = new Map<number, number>();
  for (let i = row.bars[0]; i < row.bars[1]; i++) {
    const kind = barKindOf(made.bars.kind[i] as number);
    if (kind === null || !BRACES.includes(kind)) continue;
    const line = made.bars.line[i] as number;
    lines.set(line, (lines.get(line) ?? 0) + 1);
  }
  for (const [line, n] of lines) {
    const bolt = boltFor(frame, ask?.hand ?? null, 'brace', placeOf(row.ids[line] ?? null));
    bolts.add(boltKey(bolt, 'brace'), { bolt, joint: 'brace' }, n * 2 * bolt.n);
  }
}

/** The bolts one table's joints take. */
export function jointBolts(made: SteelMade, row: SteelRowMade, table: Table, bolts: Bolts) {
  spotBolts(made, row, table, bolts);
  braceBolts(made, row, table, bolts);
}
