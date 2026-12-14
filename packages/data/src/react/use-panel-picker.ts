'use client';
import {
  kwOfPanels,
  kwpShown,
  PANEL_NUMBERS,
  type PanelNumber,
  type PanelPickerState,
  type PanelsStepState,
  panelFiltersOn,
  panelsIn,
} from '@heliogrid/domain';
import type { RoofAsk } from '@heliogrid/domain/studio-kernel';
import { useMemo } from 'react';
import { type PanelOffered, panelFilledIn, panelKindFrom, panelSized } from './panel-kind-of';
import type { PanelCard, PanelPicker } from './panels-screen-view';
import type { PanelCatalog } from './use-panel-catalog';
import { type LayoutRead, type LayoutWanted, layoutWanted } from './use-panel-layouts';

/**
 * The picker's shelf (`T-M05-004`, S19 to S21): the panels of the catalog with the design's own one
 * always among them, each with how many fit on the roofs as they are laid now.
 */

const NONE: readonly PanelOffered[] = [];

/** The shelf: the catalog's panels, the one the step lays with put first where it is not there. */
function shelfOf(read: readonly PanelOffered[], own: PanelOffered | null, narrowed: boolean) {
  if (own === null || narrowed || read.some((panel) => panel.key === own.key)) return read;
  return [own, ...read];
}

/** The layout a panel is counted by; `null` while its size is not known. */
const countedBy = (panel: PanelOffered, asks: readonly RoofAsk[]): LayoutWanted | null =>
  panelSized(panel) && asks.length > 0 ? layoutWanted(panelKindFrom(panel, panel.key), asks) : null;

/** How many panels a layout holds; `null` until it is worked out. */
export const panelsLaid = (layout: LayoutRead): number | null =>
  typeof layout === 'string' ? null : layout.rows.reduce((sum, row) => sum + panelsIn(row), 0);

export interface PickerInput {
  readonly state: PanelsStepState;
  readonly catalog: PanelCatalog;
  /** The panel the step lays with now. */
  readonly own: PanelOffered | null;
  readonly asks: readonly RoofAsk[];
  /** The roofs are so big that a count takes seconds: only the panel picked is counted. */
  readonly big: boolean;
  readonly marksFirst: readonly string[];
  /** The marks net metering asks of a panel in this market. */
  readonly marksAsked: readonly string[];
}

/** The picker's panels, the one picked, and the layouts they are counted by. */
export interface PickerShelf {
  readonly open: PanelPickerState | null;
  readonly shelf: readonly PanelOffered[];
  readonly picked: PanelOffered | null;
  readonly wanted: readonly LayoutWanted[];
  readonly narrowed: boolean;
}

export function usePickerShelf(input: PickerInput): PickerShelf {
  const { state, catalog, own, asks, big } = input;
  const open = state.foot?.kind === 'picker' ? state.foot.picker : null;
  const read = catalog.read.kind === 'ready' ? catalog.read.value : NONE;
  const opened = open !== null;
  const narrowed =
    open !== null && (open.filter.q.trim() !== '' || panelFiltersOn(open.filter) > 0);
  const { filled } = state;
  const shelf = useMemo(
    () =>
      opened
        ? shelfOf(read, own, narrowed).map((panel) => panelFilledIn(panel, filled[panel.key]))
        : NONE,
    [opened, read, own, narrowed, filled],
  );
  const picked = shelf.find((panel) => panel.key === open?.picked) ?? null;
  // The panel picked is counted first, then the shelf as it stands.
  const wanted = useMemo(() => {
    const others = big ? NONE : shelf.filter((panel) => panel !== picked);
    const order = picked === null ? others : [picked, ...others];
    return order.flatMap((panel) => countedBy(panel, asks) ?? []);
  }, [picked, shelf, asks, big]);
  return { open, shelf, picked, wanted, narrowed };
}

/** A panel as its card shows it. */
function cardOf(
  panel: PanelOffered,
  asks: readonly RoofAsk[],
  counted: boolean,
  layoutOf: (wanted: LayoutWanted) => LayoutRead,
): PanelCard {
  const by = counted ? countedBy(panel, asks) : null;
  const layout = by === null ? null : layoutOf(by);
  const fits = layout === null ? null : panelsLaid(layout);
  const { watt } = panel.spec;
  return {
    ...panel,
    sized: panelSized(panel),
    fits,
    counting: layout === 'coming',
    kwp: fits === null || watt === null ? null : kwpShown(kwOfPanels(fits, watt)),
  };
}

/** The picker as the screen draws it; `null` while it is closed. */
export function pickerViewOf(
  input: PickerInput,
  { open, shelf, picked, narrowed }: PickerShelf,
  layoutOf: (wanted: LayoutWanted) => LayoutRead,
): PanelPicker | null {
  if (open === null) return null;
  const { catalog, asks, big } = input;
  const cards = shelf.map((panel) => cardOf(panel, asks, !big || panel === picked, layoutOf));
  const card = cards.find((each) => each.key === picked?.key) ?? null;
  return {
    state: open,
    read: catalog.read,
    cards,
    narrowed,
    picked: card,
    matching: catalog.matching,
    whole: catalog.whole,
    hasMore: catalog.hasMore,
    loadingMore: catalog.loadingMore,
    marks: markedOn(catalog, shelf),
    first: input.marksFirst[0] ?? null,
    asked: [...new Set([...input.marksFirst, ...input.marksAsked])],
    unmarked: unmarkedOf(markedOn(catalog, shelf), input.marksAsked),
    technologies: technologiesOf(shelf),
    missing: card === null ? [] : PANEL_NUMBERS.filter((fact) => card.spec[fact] === null),
    filled: Object.keys(input.state.filled[card?.key ?? ''] ?? {}) as PanelNumber[],
  };
}

const technologiesOf = (shelf: readonly PanelOffered[]): readonly string[] => [
  ...new Set(shelf.flatMap((panel) => panel.spec.technology ?? [])),
];

/** The marks, each with whether the design's own panel, placed with it, is the one that carries it. */
const markedOn = (catalog: PanelCatalog, shelf: readonly PanelOffered[]) =>
  catalog.marks.map((mark) => ({
    ...mark,
    ownAlone: mark.count === 0 && shelf.some((panel) => panel.marks.includes(mark.scheme)),
  }));

/** The mark the market asks for that not one panel carries, once each was counted. */
const unmarkedOf = (marks: PanelPicker['marks'], asked: readonly string[]): string | null =>
  asked.find((scheme) =>
    marks.some((mark) => mark.scheme === scheme && mark.count === 0 && !mark.ownAlone),
  ) ?? null;
