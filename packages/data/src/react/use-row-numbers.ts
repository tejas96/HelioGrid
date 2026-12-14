'use client';
import {
  type PanelRow,
  panelsOf,
  type RowNumber,
  type RowStop,
  rowsMoved,
  type StudioDocument,
  tallIn,
} from '@heliogrid/domain';
import {
  type HandReady,
  holdOn,
  roofMountingOf,
  rowNumbersOf,
  rowsMadeAlike,
  rowsNumberHeld,
  rowsNumberSet,
  rowsShadeOf,
} from '@heliogrid/domain/studio-kernel';
import { useMemo } from 'react';
import { useHeldNow } from './objects-hand-moves';
import { roofAsksOf } from './panels-asks';
import type { RowHandInput } from './row-hand-held';
import type { RowNumberMoves, RowNumbersView } from './row-numbers-view';

/**
 * Tilt and gaps of the row in hand (`T-M05-004`, S33): its numbers on their sliders, held while one
 * slides so the model moves with it, and kept once on release, one Undo step — for this row, or for
 * every row like it.
 */

interface NumberHeld {
  readonly key: RowNumber;
  readonly value: number;
  readonly rows: readonly PanelRow[];
  readonly stop: RowStop | null;
}

/** How the rows of a flat roof are held before one of them is raised. */
function startHoldOf(document: StudioDocument, on: string) {
  const roof = document.roofs.find(({ id }) => id === on);
  const asked = roofAsksOf(document, {}).find((ask) => ask.on === on)?.hold ?? null;
  return roof === undefined ? null : holdOn(roofMountingOf(roof), false, asked);
}

export function useRowNumbers(
  {
    hand,
    dispatch,
    commit,
    editable,
  }: Pick<RowHandInput, 'hand' | 'dispatch' | 'commit' | 'editable'>,
  ready: HandReady | null,
) {
  const { shown: held, now, set } = useHeldNow<NumberHeld>();
  const open = hand?.mode === 'numbers';
  const forAll = hand?.forAll === true;
  const many = forAll || (hand?.others.length ?? 0) > 0;
  const view = useMemo((): RowNumbersView | null => {
    if (!open || ready === null) return null;
    const rows = held?.rows ?? [];
    const row = rows.find(({ id }) => id === ready.row.id) ?? ready.row;
    const by = new Map(rows.map((each) => [each.id, each]));
    const all = panelsOf(ready.design.document).rows.map((each) => by.get(each.id) ?? each);
    const numbers = rowNumbersOf(ready, row).map((number) =>
      number.key === held?.key && many ? { ...number, value: held.value } : number,
    );
    const { sloped, design } = ready;
    const southern = design.place.latitude < 0;
    const ids = new Set([ready.row, ...ready.others, ...rows].map(({ id }) => id));
    const own = all.filter(({ id }) => ids.has(id));
    const tall = tallIn(own, {
      ...{ facts: design.panel, kinds: panelsOf(design.document).kinds, among: all },
    });
    const tooHighForBlocks = own.some(
      ({ hold, on }) => hold === 'bolted' && startHoldOf(design.document, on) === 'blocks',
    );
    return {
      ...{ numbers, forAll, shade: rowsShadeOf(ready, all), tall, tooHighForBlocks },
      ...{ sloped, southern },
    };
  }, [open, ready, held, forAll, many]);
  const says = (stop: RowStop | null) => dispatch({ type: 'row_stop', stop });
  const free = editable && ready !== null && ready.row.locked !== true;
  const keep = ({ rows, stop }: Pick<NumberHeld, 'rows' | 'stop'>) => {
    set(null);
    says(stop);
    if (rows.length > 0) commit((at) => rowsMoved(at, rows));
  };
  const moves: RowNumberMoves = {
    slideNumber: (key, value) => {
      if (!free || ready === null) return;
      // Several rows are checked once, on the release: while it slides they only move.
      const next = many
        ? { rows: rowsNumberHeld(ready, key, value, forAll), stop: null }
        : rowsNumberSet(ready, key, value, false);
      set({ key, value, ...next });
    },
    keepNumber: () => {
      const at = now.current;
      if (at === null || ready === null) return;
      keep(many ? rowsNumberSet(ready, at.key, at.value, forAll) : at);
    },
    setNumber: (key, value) => {
      if (free && ready !== null) keep(rowsNumberSet(ready, key, value, forAll));
    },
    useForAll: (on) => {
      dispatch({ type: 'row_for_all', on });
      if (on && free && ready !== null) keep(rowsMadeAlike(ready));
    },
  };
  return { held: held?.rows ?? null, stop: held?.stop ?? null, view, moves };
}
