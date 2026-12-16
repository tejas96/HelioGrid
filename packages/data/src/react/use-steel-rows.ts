'use client';
import type { SiteWeatherWire } from '@heliogrid/contracts';
import type {
  History,
  SteelMarketFacts,
  SteelStepEvent,
  SteelStepState,
  SteelTiedWhy,
  StudioDocument,
} from '@heliogrid/domain';
import { useMemo, useState } from 'react';
import type { PanelsCommit } from './panels-commit';
import { useSameData } from './same-data';
import { useStableMoves } from './stable-moves';
import type { HeatC } from './steel-acts-of';
import { partActsOf } from './steel-acts-shown';
import { feetOf, jointOf } from './steel-joints-of';
import { steelManyMoves } from './steel-many-moves';
import { firstRodOf, rodActsOf } from './steel-rod-of';
import { steelRowMoves } from './steel-row-moves';
import { rowSheetOf, rowsListOf, slopeOf, splitOf } from './steel-rows-of';
import type { SteelRowsScreen } from './steel-rows-view';
import type { StepSteels } from './use-steel-made';
import { weatherFactsOf } from './weather-shown';

/** The coldest night and the hottest air of the site, where its weather says them. */
export function heatCOf(wire: SiteWeatherWire | null): HeatC | null {
  const heat = weatherFactsOf(wire).heat;
  return heat.kind === 'known' && 'highC' in heat.value
    ? { lowC: heat.value.lowC, highC: heat.value.highC }
    : null;
}

/** Each table's bars, by its place in the maker's list. */
function barsOf(answers: StepSteels['answers'], tables: readonly number[]): readonly number[] {
  const got = answers.get('steel');
  if (got === undefined || got === 'failed') return [];
  return tables.flatMap((table) => {
    const range = got.made.rows[table]?.bars;
    return range === undefined
      ? []
      : Array.from({ length: range[1] - range[0] }, (_, i) => range[0] + i);
  });
}

/** The design's own steel as the maker made it; `null` while the card stands or it is not in. */
function ownMadeOf(answers: StepSteels['answers'], cardShown: boolean) {
  const got = cardShown ? undefined : answers.get('steel');
  return got === undefined || got === 'failed' ? null : got.made;
}

/** The tables All steel lights: the ticked ones and the one tapped, as a key. */
const litOf = (picked: readonly number[] | null, lit: number | null): string =>
  [...(picked ?? []), ...(lit === null ? [] : [lit])].join();

/** What More and the card read of the design: the roof whose fall opens, a rod, the rows and the changed ones. */
function moreOf(document: StudioDocument | null) {
  const rows = document?.steel?.rows ?? [];
  const lead = rows[0]?.row;
  return {
    slopeRoof: document?.panels?.rows.find((one) => one.id === lead)?.on ?? null,
    rod: firstRodOf(document) !== null,
    rowsCount: rows.length,
    changed: rows.filter((one) => one.hand !== undefined).length,
  };
}

/**
 * The changes by hand to rows, joints and feet as the Structure step holds them (`T-M05-005`, §5,
 * `M09`–`M15`, `M18`, `M20`, `E03`, `E04`, `E11`, `E12`, `E24`, `E29`): each sheet read off the design's
 * own steel, the row lit in All steel, the rows picked there, and their acts.
 */
export function useSteelRows(input: {
  readonly here: boolean;
  readonly state: SteelStepState;
  readonly dispatch: (event: SteelStepEvent) => void;
  readonly cardShown: boolean;
  readonly answers: StepSteels['answers'];
  readonly document: StudioDocument | null;
  readonly latest: { readonly current: History<StudioDocument> | null };
  readonly editable: boolean;
  readonly commit: PanelsCommit;
  readonly facts: SteelMarketFacts;
  readonly tied: SteelTiedWhy | null;
  readonly heat: HeatC | null;
}): SteelRowsScreen {
  const { here, state, document, facts, answers } = input;
  const [lit, setLit] = useState<number | null>(null);
  const made = ownMadeOf(answers, input.cardShown);
  const foot = here ? state.foot : null;
  const source = useMemo(() => ({ document, made, facts }), [document, made, facts]);
  const row = useSameData(rowSheetOf(source, foot, foot?.kind === 'row' ? state.picked : null));
  const joint = useSameData(jointOf(source, foot));
  const feet = useSameData(feetOf(source, foot, input.tied));
  const rows = useSameData(rowsListOf(source, foot, state.picked, lit));
  const slope = useSameData(slopeOf(source, foot));
  const rest = here && foot === null && input.editable && made !== null;
  const split = useSameData(rest ? splitOf(source, state.notHere) : null);
  const acts = useSameData(partActsOf(source, foot, input.heat) ?? rodActsOf(document, foot));
  const open =
    [row, joint, feet, rows, slope, split].some((one) => one !== null) || foot?.kind === 'rod';
  const context = {
    ...{ state, dispatch: input.dispatch, commit: input.commit, editable: input.editable },
    light: setLit,
  };
  const moves = useStableMoves({
    ...steelRowMoves({
      ...context,
      source: () => ({ document: input.latest.current?.present ?? null, made, facts }),
    }),
    ...steelManyMoves(context),
  });
  const shown = foot?.kind === 'rows' ? litOf(state.picked, lit) : '';
  const litBars = useMemo(
    () => barsOf(answers, shown === '' ? [] : shown.split(',').map(Number)),
    [answers, shown],
  );
  const { slopeRoof, rod, rowsCount, changed } = useSameData(moreOf(document));
  const keep = state.keepOwn;
  const change = useMemo(
    () => (foot?.kind === 'card' && rowsCount > 0 ? { changed, keep } : null),
    [foot?.kind, rowsCount, changed, keep],
  );
  return useMemo(
    () => ({
      row,
      joint,
      feet,
      rows,
      slope,
      split,
      acts,
      open,
      slopeRoof,
      rod,
      rowsCount,
      change,
      lit: litBars,
      moves,
    }),
    [
      row,
      joint,
      feet,
      rows,
      slope,
      split,
      acts,
      open,
      slopeRoof,
      rod,
      rowsCount,
      change,
      litBars,
      moves,
    ],
  );
}
