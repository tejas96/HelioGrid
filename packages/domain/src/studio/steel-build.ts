import type { SteelJoint } from './steel-frame';
import type { SteelPartName } from './steel-parts';

/**
 * How the steel is built (`T-M05-005`): the order of work on the roof, one step at a time, each with
 * the parts it puts up and the joints it tightens. The blocks wait for their concrete to cure (the
 * pack's `foot.cureDays`) before any steel stands on them. A step with no part on this roof is left
 * out by the screen.
 */
export const STEEL_BUILD_STEPS = [
  'blocks',
  'plates',
  'feet',
  'base',
  'legs',
  'rafters',
  'purlins',
  'rails',
  'braces',
  'clamps',
  'panels',
] as const;
export type SteelBuildStep = (typeof STEEL_BUILD_STEPS)[number];

/**
 * The parts each step puts up, by the name Parts gives them, so a step counts what Parts counts and
 * never a sum of two kinds. The first is the part the step is named by; the panels are counted apart.
 */
export const STEEL_BUILD_PARTS: Readonly<Record<SteelBuildStep, readonly SteelPartName[]>> = {
  blocks: ['block', 'cap', 'mat', 'ballast'],
  plates: ['plate', 'anchor', 'j_bolt'],
  feet: [
    'roof_foot',
    'hook',
    'bracket',
    'seam_clamp',
    'screw',
    'hanger',
    'line_anchor',
    'flashing',
  ],
  base: ['base'],
  legs: ['leg', 'post'],
  rafters: ['rafter', 'beam'],
  purlins: ['purlin', 'long', 'rail', 'cable', 'cleat', 'joint_plate'],
  rails: ['roof_rail', 'short_rail', 'under_rail'],
  braces: ['brace', 'cross', 'knee', 'lip_plate', 'rod'],
  clamps: [
    'mid_clamp',
    'end_clamp',
    'earth',
    'tray',
    'gutter',
    'downpipe',
    'edge_flashing',
    'shield',
  ],
  panels: [],
};

/** The joints each step tightens, in the order they are tightened; none for a step that tightens nothing. */
export const STEEL_BUILD_JOINTS: Readonly<Record<SteelBuildStep, readonly SteelJoint[]>> = {
  blocks: [],
  plates: ['anchor'],
  feet: [],
  base: [],
  legs: ['leg_plate'],
  rafters: ['leg_rafter'],
  purlins: ['rafter_purlin', 'bar_join'],
  rails: [],
  braces: ['brace'],
  clamps: ['clamp', 'panel_bolt'],
  panels: [],
};

/**
 * What a step tightens, as its words name it: a joint's bolts — `anchor` is the nut on a J-bolt cast
 * in its block — or an anchor set in the slab under a plate, tightened to its own maker's torque.
 */
export type SteelBuildTight = SteelJoint | 'slab_anchor';
