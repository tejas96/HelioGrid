import type { SteelJointFacts } from '../format/steel-joint-facts';
import type { SteelBolt, SteelFrame, SteelJoint } from './steel';
import { crushSleeveOf, type SteelBoltMade } from './steel-bolt-fit';
import { boltKey, type Tally } from './steel-list-feet';
import {
  type SteelMade,
  type SteelRowMade,
  type SteelSpotKind,
  spotBoltKey,
  spotKindOf,
} from './steel-maker';

/**
 * The bolts of the parts list (`T-M05-005`): each small part's own bolt as the maker fastened it — a
 * person's, where they set one for its place, as long as what it goes through — else its frame's for
 * the joint; and what goes on them: a crush sleeve in each closed tube a bolt crosses, a square plate
 * washer under each nut on a slot and over each cast J-bolt's wider hole.
 */

/** The joint whose bolts hold each small part, and how many of its bolt one part takes. */
const SPOT_JOINTS: Readonly<
  Partial<Record<SteelSpotKind, { joint: SteelJoint; each: (bolt: SteelBolt) => number }>>
> = {
  cleat: { joint: 'rafter_purlin', each: (bolt) => bolt.n },
  mid: { joint: 'clamp', each: (bolt) => bolt.n },
  end: { joint: 'clamp', each: (bolt) => bolt.n },
  splice: { joint: 'bar_join', each: (bolt) => bolt.n },
  sleeve: { joint: 'bar_join', each: (bolt) => bolt.n },
  brace_bolt: { joint: 'brace', each: (bolt) => bolt.n },
  // One spot is one bolt through a panel's hole, or one bolt of leg to rafter: a leg's cleat plate
  // takes the joint's `n` through the leg and `n` through the rafter, one spot each.
  panel_bolt: { joint: 'panel_bolt', each: () => 1 },
  bolt: { joint: 'leg_rafter', each: () => 1 },
};
/** More than there are kinds of small part: a part's kind and its bolt make one number. */
const KINDS = 64;

/** What the joints take: bolts by joint and size, crush sleeves by bolt and length, plate washers by size. */
export interface JointTallies {
  readonly bolts: Tally<{ bolt: SteelBolt; joint: SteelJoint; sleeved: boolean }>;
  readonly sleeves: Tally<{ joint: SteelJoint; d: number; mm: number }>;
  readonly washers: Tally<{ joint: SteelJoint; d: number; mm: readonly [number, number] }>;
}

/** A table's frame, whose bolts a part with none of its own takes. */
interface Table {
  readonly frame: SteelFrame;
}

/** `parts` parts' bolts of one joint, each part's as made: the bolts, their sleeves and washers. */
function addMade(
  tallies: JointTallies,
  joint: SteelJoint,
  made: SteelBolt & Partial<SteelBoltMade>,
  parts: number,
  each: number,
) {
  const sleevesMm = made.sleevesMm ?? [];
  const sleeved = sleevesMm.length > 0;
  tallies.bolts.add(
    `${boltKey(made, joint)}|${sleeved}`,
    { bolt: made, joint, sleeved },
    parts * each,
  );
  for (const mm of sleevesMm)
    tallies.sleeves.add(`${joint}|${made.d}|${mm}`, { joint, d: made.d, mm }, parts);
  addWashers(tallies, joint, made, parts);
}

/** The plate washers `parts` parts' bolts take. */
function addWashers(
  tallies: JointTallies,
  joint: SteelJoint,
  made: SteelBolt & Partial<SteelBoltMade>,
  parts: number,
) {
  const { washer } = made;
  if (washer === undefined || washer === null) return;
  const key = `${joint}|${made.d}|${washer.mm.join('x')}`;
  tallies.washers.add(key, { joint, d: made.d, mm: washer.mm }, parts * washer.n);
}

/**
 * The bolts one table's joints take, their crush sleeves and their plate washers: each small part's,
 * counted by its kind and its own bolt first.
 */
export function jointBolts(
  made: SteelMade,
  row: SteelRowMade,
  { frame }: Table,
  tallies: JointTallies,
) {
  const spots = new Map<number, number>();
  for (let i = row.spots[0]; i < row.spots[1]; i++) {
    const key = spotBoltKey(made.spots, i) * KINDS + (made.spots.kind[i] as number);
    spots.set(key, (spots.get(key) ?? 0) + 1);
  }
  for (const [key, n] of spots) {
    const kind = spotKindOf(key % KINDS);
    const own = made.bolts[Math.floor(key / KINDS)];
    // An anchor is counted with its foot (`feetOf`); a cast J-bolt's square washer, here.
    if (kind === 'anchor' && own?.washer) addWashers(tallies, 'anchor', own, n);
    const joint = kind === null ? undefined : SPOT_JOINTS[kind];
    if (joint === undefined) continue;
    const bolt = own ?? frame.bolts[joint.joint];
    addMade(tallies, joint.joint, bolt, n, joint.each(bolt));
  }
}

/** The joints' lines of the list: bolts, crush sleeves with their own section, and square plate washers. */
export const jointsListed = (
  tallies: JointTallies,
  joints: Pick<SteelJointFacts, 'crushWallMm'>,
) => ({
  bolts: tallies.bolts.list(),
  sleeves: tallies.sleeves.list().map((one) => ({ ...one, ...crushSleeveOf(one.d, joints) })),
  washers: tallies.washers.list(),
});
