import type { SteelJoint } from './steel-frame';

/**
 * How the steel is built (`T-M05-005`): the order of work on the roof, one step at a time, each with
 * the joints it tightens. The blocks wait for their concrete to cure (the pack's `foot.cureDays`)
 * before any steel stands on them. A step with no part on this roof is left out by the screen.
 */
export const STEEL_BUILD_STEPS = [
  'blocks',
  'plates',
  'legs',
  'rafters',
  'purlins',
  'braces',
  'clamps',
  'panels',
] as const;
export type SteelBuildStep = (typeof STEEL_BUILD_STEPS)[number];

/** The joints each step tightens, in the order they are tightened; none for a step that tightens nothing. */
export const STEEL_BUILD_JOINTS: Readonly<Record<SteelBuildStep, readonly SteelJoint[]>> = {
  blocks: [],
  plates: ['anchor'],
  legs: ['leg_plate'],
  rafters: ['leg_rafter'],
  purlins: ['rafter_purlin', 'bar_join'],
  braces: ['brace'],
  clamps: ['clamp', 'panel_bolt'],
  panels: [],
};
