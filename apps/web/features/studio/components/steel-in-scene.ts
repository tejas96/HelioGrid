'use client';
import type { SteelViewDrawn, StudioScreen } from '@heliogrid/data/react';
import type { GroundPoint, MeasurementSystem, ModelPoint } from '@heliogrid/domain';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import { useFormat } from '@heliogrid/ui';
import { useMemo } from 'react';

/**
 * A view of the Structure step's steel as the scene takes it (`T-M05-005`): what it draws differently,
 * the camera it takes over, the words its marks say, and where a tap on the roof goes in the leg plan;
 * the words of the marks taps on the roof leave; the name of the thing legs with no free place stand
 * on, as their note names it (`E02`); and the words on a picked lightning rod (`E24`).
 */
export interface SteelInScene {
  readonly view: SteelViewDrawn | null;
  readonly words: StudioCanvasWords['steel']['views'];
  readonly taps: StudioCanvasWords['steel']['taps'];
  readonly units: MeasurementSystem;
  readonly onPlanTap: (at: GroundPoint) => void;
  readonly thing: { readonly at: ModelPoint; readonly name: string } | null;
  /** A rod's height by its number among the design's rods (`null`: the only one), and its earth wire. */
  readonly rod: {
    readonly mark: (n: number | null, metres: number) => string;
    readonly wire: string;
  };
}

export function useSteelInScene(
  { steel, units }: Pick<StudioScreen, 'steel' | 'units'>,
  words: StudioCanvasWords,
): SteelInScene {
  const { drawn } = steel.views;
  const { planTap } = steel.views.moves;
  const { views: own, taps } = words.steel;
  const stuck = steel.roofs.feet?.stuck ?? null;
  const at = stuck?.look?.at ?? null;
  // A thing of the Objects step by its kind's name; a slab joint as the taps name it; nothing else.
  const name =
    stuck?.named != null
      ? words.objectKind(stuck.named)
      : stuck?.thing === 'joint'
        ? taps.joint
        : null;
  const thing = useMemo(() => (at === null || name === null ? null : { at, name }), [at, name]);
  const format = useFormat();
  const acts = words.steel.rows.act;
  const rod = useMemo(
    () => ({
      mark: (n: number | null, metres: number) =>
        acts.rodMark(n, format.steelLength(metres, units)),
      wire: acts.rodWire,
    }),
    [acts, format, units],
  );
  return useMemo(
    () => ({ view: drawn, words: own, taps, units, onPlanTap: planTap, thing, rod }),
    [drawn, own, taps, units, planTap, thing, rod],
  );
}
