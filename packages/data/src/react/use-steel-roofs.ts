'use client';
import {
  cardLinesOf,
  floorOn,
  type History,
  lineBlocked,
  type RoofScene,
  roofMaterialNow,
  roofNameOf,
  type SteelStepEvent,
  type SteelStepState,
  type StepInHand,
  type StudioDocument,
} from '@heliogrid/domain';
import { raiseOf, type SteelAnswer, type SteelClash } from '@heliogrid/domain/studio-kernel';
import { useMemo, useState } from 'react';
import type { PanelsCommit } from './panels-commit';
import { useSameData, useSameFields } from './same-data';
import { useStableMoves } from './stable-moves';
import { steelAskStartsOf } from './steel-ask-starts';
import type { SteelTapsDrawn } from './steel-drawn';
import { steelRoofMoves } from './steel-roof-moves';
import type {
  FeetThing,
  SteelAskView,
  SteelFloorView,
  SteelPergolaView,
  SteelRibsView,
  SteelRoofsScreen,
  SteelThingsView,
} from './steel-roofs-view';
import { type CardSource, cardFactsOf } from './use-steel-card';
import type { SteelMakers } from './use-steel-makers';
import { useSteelTaps } from './use-steel-taps';

/**
 * The card's questions and the sheets of the steel chosen (`T-M05-005`): what each question shows and starts at, the floor of one roof at a time, the legs that met a
 * thing, a pergola's head room and the rail-less points with no rib, with their acts.
 */

/** What a leg met, in the words a line says. */
const THING: Readonly<Record<SteelClash, FeetThing>> = {
  thing: 'thing',
  opening: 'opening',
  edge: 'edge',
  drain: 'drain',
  joint: 'joint',
  house_end: 'edge',
  keep_free: 'thing',
  safety: 'thing',
  walk: 'thing',
};

/** The legs of the design's own steel that met a thing: moved off it, or with no free place. */
function feetOf(answer: SteelAnswer | null): SteelThingsView | null {
  const tables = answer?.made.rows ?? [];
  const notes = tables.flatMap((table) => table.notes.map((note) => ({ table, note })));
  const moved = notes.flatMap(({ note }) => (note.kind === 'moved' ? [note] : []));
  const stuck = notes.flatMap(({ table, note }) =>
    note.kind === 'stuck'
      ? [{ note, beam: note.line > 0 && note.line + 1 < table.lines.length }]
      : [],
  );
  const [firstMoved] = moved;
  const [firstStuck] = stuck;
  if (firstMoved === undefined && firstStuck === undefined) return null;
  return {
    moved:
      firstMoved === undefined
        ? null
        : { lines: moved.length, thing: THING[firstMoved.why], byM: Math.abs(firstMoved.by) },
    stuck:
      firstStuck === undefined
        ? null
        : { legs: stuck.length, thing: THING[firstStuck.note.why], beam: firstStuck.beam },
  };
}

/** The rail-less points with no rib, and the slide of each row that lands the most. */
function ribsOf(answer: SteelAnswer | null) {
  let points = 0;
  let after = 0;
  let slideM = 0;
  const slides = new Map<string, number>();
  for (const table of answer?.made.rows ?? []) {
    for (const note of table.notes) {
      if (note.kind !== 'no_rib') continue;
      points += note.points;
      after += note.after;
      if (slideM === 0) slideM = note.slideM;
      for (const row of table.rows) slides.set(row, note.slideM);
    }
  }
  return { points, after, slideM, slides };
}

export function useSteelRoofs(input: {
  readonly here: boolean;
  readonly state: SteelStepState;
  readonly dispatch: (event: SteelStepEvent) => void;
  readonly document: StudioDocument | null;
  readonly latest: () => StudioDocument | null;
  /** The design's history: an Undo or a Redo starts a run of taps again. */
  readonly history: { readonly current: History<StudioDocument> | null };
  /** The roofs as the 3D draws them: where a tap lands. */
  readonly scene: RoofScene;
  readonly editable: boolean;
  readonly source: CardSource;
  readonly makers: SteelMakers;
  /** The design's own steel as the maker made it; `null` while it is not in or the card stands. */
  readonly own: SteelAnswer | null;
  /** Nothing stands over the bar: the legs' line may take the foot. */
  readonly atRest: boolean;
  readonly commitSteel: PanelsCommit;
  readonly commitPanels: PanelsCommit;
  readonly toStep: (step: StepInHand) => boolean;
}): {
  readonly roofs: SteelRoofsScreen;
  readonly open: boolean;
  /** What the floor keeps of the kind being tapped, on the 3D. */
  readonly taps: SteelTapsDrawn | null;
} {
  const { document, state, source, own } = input;
  const foot = input.here ? state.foot : null;
  const facts = source.formats.steel;
  const [floorPick, setFloorPick] = useState<string | null>(null);
  const starts = useMemo(() => steelAskStartsOf(facts), [facts]);

  const ask = useMemo((): SteelAskView | null => {
    if (foot?.kind !== 'ask' || document === null) return null;
    const lines = cardLinesOf(document, cardFactsOf(source, document));
    const line = lines.find((each) => each.key === foot.line);
    const first = line?.roofs[0];
    if (line === undefined || first === undefined) return null;
    const rows = document.panels?.rows.filter((row) => line.rows.includes(row.id)) ?? [];
    const spec = document.panels?.kinds.find((kind) => kind.id === rows[0]?.kind)?.spec;
    const stone = line.material === 'stone_slab';
    return {
      ask: foot.ask,
      line: line.key,
      material: line.material,
      roof: roofNameOf(document, first),
      floor: floorOn(document, line.roofIds[0] ?? '') ?? null,
      starts: stone ? { ...starts, beamsM: starts.stoneBeamsM } : starts,
      clamp: { fromMm: spec?.clampFromMm ?? null, toMm: spec?.clampToMm ?? null },
      blocks: lineBlocked(line),
    };
  }, [foot, document, source, starts]);

  const floor = useMemo((): SteelFloorView | null => {
    if (foot?.kind !== 'floor' || document === null) return null;
    const withPanels = new Set(document.panels?.rows.map((row) => row.on) ?? []);
    const roofs = document.roofs.flatMap((roof, index) =>
      withPanels.has(roof.id)
        ? [{ id: roof.id, roof: roofNameOf(document, index), material: roofMaterialNow(roof) }]
        : [],
    );
    const shown = roofs.find((roof) => roof.id === floorPick) ?? roofs[0];
    if (shown === undefined) return null;
    return {
      roofs,
      roof: shown.id,
      material: shown.material,
      floor: floorOn(document, shown.id) ?? null,
      fallStart: facts.fallIn,
      starts,
    };
  }, [foot, document, floorPick, facts, starts]);

  const feet = useSameData(input.atRest && input.editable && !state.feetSeen ? feetOf(own) : null);
  const ribsMade = useMemo(() => ribsOf(own), [own]);
  const steel = document?.steel;
  const pergolaFrame = steel?.frames.find((frame) => frame.pergola !== undefined);
  const pergolaRows = useMemo(() => {
    const id = pergolaFrame?.id;
    return new Set(steel?.rows.filter((row) => row.frame === id).map((row) => row.row) ?? []);
  }, [steel, pergolaFrame]);
  const headM = useMemo(() => {
    const lows = (own?.made.rows ?? [])
      .filter((table) => table.rows.some((row) => pergolaRows.has(row)))
      .flatMap((table) => (table.lowestM === null ? [] : [table.lowestM]));
    return lows.length === 0 ? null : Math.min(...lows);
  }, [own, pergolaRows]);
  // The subsidy's free height where the market asks one (India: 2.44 m), else head room (2.10 m).
  const askedM = source.formats.steel.shield
    ? (facts.rules.walkUnderFreeM ?? facts.rules.headRoomM)
    : facts.rules.headRoomM;
  const raiseM = headM === null ? null : raiseOf(headM, askedM);
  const pergola = useSameData(
    foot?.kind === 'pergola' && pergolaFrame?.pergola !== undefined
      ? ({
          spanM: pergolaFrame.pergola.spanM.metres,
          rain: pergolaFrame.pergola.rain,
          headM,
          askedM,
          raiseM: raiseM === null || raiseM <= 0 ? null : raiseM,
        } satisfies SteelPergolaView)
      : null,
  );
  const ribs = useMemo((): SteelRibsView | null => {
    if (foot?.kind !== 'ribs' || document === null) return null;
    const row = document.panels?.rows.find((one) => ribsMade.slides.has(one.id));
    const spec = document.panels?.kinds.find((kind) => kind.id === row?.kind)?.spec;
    const from = spec?.clampFromMm ?? null;
    const to = spec?.clampToMm ?? null;
    const on = new Set(
      document.panels?.rows.flatMap((one) => (ribsMade.slides.has(one.id) ? [one.on] : [])),
    );
    const tapped = (roof: string) => {
      const floor = floorOn(document, roof);
      return floor?.ribAt !== undefined || floor?.lapAt !== undefined;
    };
    return {
      ribTapped: on.size > 0 && [...on].every(tapped),
      rangeMm: from === null || to === null ? null : to - from,
      points: ribsMade.points,
      after: ribsMade.after,
      slideM: ribsMade.slideM,
    };
  }, [foot, document, ribsMade]);

  const taps = useSteelTaps({
    ...{ foot, document, latest: input.latest, history: input.history, scene: input.scene },
    ...{ editable: input.editable, starts, commit: input.commitSteel },
  });
  const moves = useStableMoves(
    steelRoofMoves({
      dispatch: input.dispatch,
      document: input.latest,
      source: () => source,
      commitSteel: input.commitSteel,
      commitPanels: input.commitPanels,
      toStep: input.toStep,
      makers: input.makers,
      askLine: foot?.kind === 'ask' ? foot.line : null,
      floorRoof: floor?.roof ?? null,
      setFloorRoof: setFloorPick,
      own: () => own,
      raise: () =>
        raiseM === null || raiseM <= 0 || headM === null
          ? null
          : { rows: pergolaRows, toM: lowOfRows(input.latest(), pergolaRows) + raiseM },
      slides: () => ribsMade.slides,
      taps,
    }),
  );
  const maker = useSameData(
    foot?.kind === 'maker'
      ? {
          ready: foot.ready,
          adding: input.makers.adding,
          failed: input.makers.failed,
          addable: input.makers.addable,
        }
      : null,
  );
  const more = useSameData({ pergola: pergolaFrame !== undefined, ribs: ribsMade.points > 0 });
  const roofs = useSameFields<SteelRoofsScreen>({
    ask,
    floor,
    maker,
    feet,
    pergola,
    ribs,
    tap: taps.view,
    more,
    moves,
  });
  const open =
    ask !== null || floor !== null || maker !== null || pergola !== null || ribs !== null;
  return { roofs, open, taps: taps.drawn };
}

/** The lowest low edge of some rows, where they stand now. */
function lowOfRows(document: StudioDocument | null, rows: ReadonlySet<string>): number {
  const lows = (document?.panels?.rows ?? []).filter((row) => rows.has(row.id));
  return lows.length === 0 ? 0 : Math.min(...lows.map((row) => row.low.metres));
}
