import { STEEL_BUILD_JOINTS, type SteelBuildStep, steelBoltName } from '@heliogrid/domain';
import type { SteelList } from '@heliogrid/domain/studio-kernel';
import { sleeveSize, washerSize } from './steel-joint-sizes';
import type { SteelBuildView } from './steel-views-view';

/**
 * What a step of how it is built puts on its joints (`T-M05-005`): the bolts, plate washers and crush
 * sleeves of the joints it tightens, each as Parts counts it; the legs' fixings and vents; each torque.
 */

/** The bolts of some joints, one line for each bolt as it is bought — as Parts adds them. */
function boltLines(bolts: SteelList['bolts']) {
  const by = new Map<string, number>();
  for (const one of bolts) {
    const bolt = steelBoltName(one.bolt);
    by.set(bolt, (by.get(bolt) ?? 0) + one.n);
  }
  return [...by].map(([bolt, n]) => ({ bolt, n }));
}

/** The legs on base plates by their plate's fixing — J-bolts cast in a block, or anchors set in the slab — the more first. */
function fixingsOf(list: SteelList) {
  const cast = list.plates.reduce((sum, one) => sum + (one.cast ? one.n : 0), 0);
  const set = list.plates.reduce((sum, one) => sum + (one.cast ? 0 : one.n), 0);
  return [
    { cast: true, plates: cast },
    { cast: false, plates: set },
  ]
    .filter((one) => one.plates > 0)
    .sort((a, b) => b.plates - a.plates);
}

/**
 * Each joint a step tightens; an anchor as it is set: a J-bolt's nut, or an anchor in the slab. A bolt
 * through a closed tube says its crush sleeve: the table's torque holds with it.
 */
function tightensOf(list: SteelList, step: SteelBuildStep): SteelBuildView['tightens'] {
  const seen = new Set<string>();
  return STEEL_BUILD_JOINTS[step].flatMap((joint) => {
    const held =
      joint === 'anchor'
        ? list.anchors.map((one) => ({
            joint: one.cast ? ('anchor' as const) : ('slab_anchor' as const),
            bolt: one.bolt,
            sleeved: false,
          }))
        : list.bolts.filter((one) => one.joint === joint);
    return held
      .map((one) => ({
        joint: one.joint,
        bolt: steelBoltName(one.bolt),
        nm: one.bolt.torqueNm,
        sleeved: one.sleeved,
      }))
      .filter((one) => {
        const key = `${one.joint}|${one.bolt}|${one.sleeved}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
  });
}

/** The lines of what goes on a step's bolts, one for each as it is bought, however many joints take it. */
function sizedLines<One extends { readonly joint: string; readonly n: number }>(
  list: readonly One[],
  joints: readonly string[],
  size: (one: One) => string,
) {
  const by = new Map<string, number>();
  for (const one of list.filter((each) => joints.includes(each.joint)))
    by.set(size(one), (by.get(size(one)) ?? 0) + one.n);
  return [...by].map(([name, n]) => ({ size: name, n }));
}

/** The joints' lines of one step of how it is built. */
export const buildJointsOf = (list: SteelList, step: SteelBuildStep) => {
  const joints: readonly string[] = STEEL_BUILD_JOINTS[step];
  return {
    bolts: boltLines(list.bolts.filter((one) => joints.includes(one.joint))),
    washers: sizedLines(list.washers, joints, washerSize),
    sleeves: sizedLines(list.sleeves, joints, sleeveSize),
    slotted: step === 'rafters' && list.washers.some((one) => one.joint === 'leg_rafter'),
    vents: step === 'legs' ? list.vents : [],
    fixings: step === 'legs' ? fixingsOf(list) : [],
    tightens: tightensOf(list, step),
  };
};
