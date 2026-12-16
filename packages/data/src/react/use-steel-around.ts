'use client';
import type {
  FormatPack,
  History,
  RoofFacts,
  RoofScene,
  SteelCardNote,
  StructureFoot,
  StudioDocument,
} from '@heliogrid/domain';
import type { SteelAnswer } from '@heliogrid/domain/studio-kernel';
import { useMemo } from 'react';
import type { PanelsCommit } from './panels-commit';
import type { SteelPartsDrawn } from './steel-drawn';
import type { EngineerScreen, SteelFollowScreen } from './steel-follow-view';
import type { FramesScreen } from './steel-frames-view';
import { roofHereOf } from './steel-roof-here';
import type { SiteWeatherRead } from './use-site-weather';
import { useSteelEngineer } from './use-steel-engineer';
import { useSteelFollow } from './use-steel-follow';
import { useSteelFrames } from './use-steel-frames';

/**
 * What stands round the Structure step's own work (`T-M05-005`): what changed while it was away
 * (`E34`), the company's own frames (`E20`, `E21`) and the engineer's list (`E25`), each opened from More
 * and closed back to the bar.
 */
export function useSteelAround(input: {
  readonly here: boolean;
  readonly document: StudioDocument | null;
  readonly latest: { readonly current: History<StudioDocument> | null };
  readonly system: (next: History<StudioDocument>) => void;
  readonly editable: boolean;
  readonly commit: PanelsCommit;
  readonly formats: FormatPack;
  readonly scene: RoofScene;
  readonly facts: RoofFacts;
  readonly site: SiteWeatherRead;
  readonly foot: StructureFoot | null;
  readonly own: { readonly answer: SteelAnswer | null; readonly notes: readonly SteelCardNote[] };
  readonly moves: {
    readonly close: () => void;
    readonly openOwn: (part: 'frames' | 'engineer') => void;
  };
}): {
  readonly screen: {
    readonly follow: SteelFollowScreen;
    readonly frames: FramesScreen | null;
    readonly engineer: EngineerScreen | null;
  };
  readonly lit: SteelPartsDrawn | null;
} {
  const { here, document, foot, own, moves, formats, scene, facts, site } = input;
  const follow = useSteelFollow({ ...input, answer: own.answer });
  const framesOpen = here && foot?.kind === 'frames';
  const windKmh = site.codeWindKmh;
  const rule = formats.steel.edgeStrip;
  // This roof's facts are worked out while the frames' sheet is open: the edge strip reads the roofs.
  const roofHere = useMemo(
    () =>
      framesOpen && document !== null
        ? roofHereOf({ document, scene, facts, rule, windKmh })
        : NO_HERE,
    [framesOpen, document, scene, facts, rule, windKmh],
  );
  const frames = useSteelFrames({
    open: framesOpen,
    document,
    latest: () => input.latest.current?.present ?? null,
    editable: input.editable,
    commit: input.commit,
    here: roofHere,
    close: moves.close,
    engineer: () => moves.openOwn('engineer'),
  });
  const engineer = useSteelEngineer({
    open: here && foot?.kind === 'engineer',
    document,
    formats,
    weather: site.read.kind === 'ready' ? site.read.value : null,
    answer: own.answer,
    notes: own.notes,
    close: moves.close,
  });
  const screen = useMemo(
    () => ({ follow: follow.screen, frames, engineer }),
    [follow.screen, frames, engineer],
  );
  return { screen, lit: follow.lit };
}

const NO_HERE = {
  panelLongM: null,
  edgeStrip: null,
  lowM: null,
  spanM: null,
  tiltDeg: null,
  windMs: null,
  houseM: null,
  ground: null,
} as const;
