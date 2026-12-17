'use client';
import {
  byEngineerStanding,
  type CardFrame,
  type RoofScene,
  type StudioDocument,
} from '@heliogrid/domain';
import { useMemo } from 'react';
import type { SteelDrawn, SteelFallDrawn, SteelRodDrawn, SteelTapsDrawn } from './steel-drawn';
import type { SteelBarActs, SteelSplitView } from './steel-rows-view';
import { steelSplitDrawnOf } from './steel-split-of';
import { steelDrawnOf } from './steel-step-shown';
import type { WalksDrawn } from './steel-walks-view';
import type { StepSteels } from './use-steel-made';

/**
 * What the 3D draws of the Structure step (`T-M05-005`): the steel there is — the offer in blue glass, or
 * the design's own — the walkways, a picked purlin's clamp zones, the floor's own marks, and what the
 * roofs being tapped show; while a slab joint's split is asked, the joint on the floor, drawn as a tap
 * on it is (`E04`).
 */
export function useSteelStepDrawn(input: {
  readonly here: boolean;
  readonly answers: StepSteels['drawn'];
  readonly frame: CardFrame | null;
  readonly cardShown: boolean;
  readonly walks: WalksDrawn;
  readonly acts: SteelBarActs | null;
  readonly taps: SteelTapsDrawn | null;
  readonly split: SteelSplitView | null;
  readonly document: StudioDocument | null;
  readonly scene: RoofScene;
  readonly floor: {
    readonly rods: readonly SteelRodDrawn[];
    readonly fall: readonly SteelFallDrawn[];
  };
}): Omit<SteelDrawn, 'weather' | 'lit' | 'marked'> {
  const { here, answers, frame, cardShown, walks, acts, split, document, scene, floor } = input;
  const zones = useMemo(
    () => (acts?.kind === 'purlin' ? { row: acts.row, zones: acts.zones } : null),
    [acts],
  );
  const taps = useMemo(
    () =>
      input.taps ??
      (split === null || document === null ? null : steelSplitDrawnOf(document, scene, split)),
    [input.taps, split, document, scene],
  );
  const byEngineer = document?.steel?.byEngineer;
  const panels = document?.panels;
  const marked = useMemo(() => byEngineerStanding(byEngineer, panels), [byEngineer, panels]);
  return useMemo(
    () => ({
      ...steelDrawnOf(here, answers, frame, cardShown, marked),
      walks,
      zones,
      taps,
      ...floor,
    }),
    [here, answers, frame, cardShown, marked, walks, zones, taps, floor],
  );
}
