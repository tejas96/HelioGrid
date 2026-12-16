'use client';
import type { SteelViewDrawn, StudioScreen } from '@heliogrid/data/react';
import type { GroundPoint, MeasurementSystem } from '@heliogrid/domain';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import { useMemo } from 'react';

/**
 * A view of the Structure step's steel as the scene takes it (`T-M05-005`): what it draws differently,
 * the camera it takes over, the words its marks say, and where a tap on the roof goes in the leg plan.
 */
export interface SteelInScene {
  readonly view: SteelViewDrawn | null;
  readonly words: StudioCanvasWords['steel']['views'];
  readonly units: MeasurementSystem;
  readonly onPlanTap: (at: GroundPoint) => void;
}

export function useSteelInScene(
  { steel, units }: Pick<StudioScreen, 'steel' | 'units'>,
  words: StudioCanvasWords,
): SteelInScene {
  const { drawn } = steel.views;
  const { planTap } = steel.views.moves;
  const own = words.steel.views;
  return useMemo(
    () => ({ view: drawn, words: own, units, onPlanTap: planTap }),
    [drawn, own, units, planTap],
  );
}
