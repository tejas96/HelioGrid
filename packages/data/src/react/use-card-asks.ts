'use client';
import {
  cardStands,
  PANEL_LIES,
  type PanelKind,
  type PanelLie,
  type PanelsStepState,
  type RoofFacts,
  type RoofScene,
  type StudioDocument,
} from '@heliogrid/domain';
import type { RoofAsk } from '@heliogrid/domain/studio-kernel';
import { useMemo } from 'react';
import { type CardKept, type KeptInput, keptOn, NOTHING_KEPT } from './card-kept';
import { type PanelOffered, panelKindFrom, panelSized } from './panel-kind-of';
import { type RoofToLay, roofAsksOf, roofsToLay } from './panels-asks';
import { type LayoutWanted, layoutWanted } from './use-panel-layouts';
import type { PanelSuns } from './use-panel-suns';

/** What the card asks the panel maths for. */
export interface CardAsks {
  readonly open: boolean;
  readonly kind: PanelKind | null;
  readonly roofs: readonly RoofToLay[];
  /** How a flat roof's rows lie now. */
  readonly lie: PanelLie;
  /** Each way a flat roof's rows may lie, the one picked first; one alone where no row stands on a frame. */
  readonly lies: readonly { readonly lie: PanelLie; readonly wanted: LayoutWanted }[];
  readonly asks: readonly RoofAsk[];
  /** The rows of these roofs that stay. */
  readonly kept: CardKept;
  /** Every roof of the design that can hold panels, by id: a change is for them all, or for one. */
  readonly all: readonly string[];
}

const NO_ASKS: CardAsks = {
  open: false,
  kind: null,
  roofs: [],
  lie: PANEL_LIES[0],
  lies: [],
  asks: [],
  kept: NOTHING_KEPT,
  all: [],
};

/** The layouts the open card needs, the picked one first. */
export function useCardAsks(input: {
  readonly state: PanelsStepState;
  readonly document: StudioDocument | null;
  readonly roofFacts: RoofFacts;
  readonly panel: PanelOffered | null;
  readonly scene: RoofScene;
  readonly suns: PanelSuns;
  readonly design: KeptInput['design'];
}): CardAsks {
  const { state, document, roofFacts, panel, scene, suns, design } = input;
  const open = cardStands(state.foot);
  const { choices, on, changes, keep } = state.card;
  return useMemo(() => {
    if (!open || document === null) return NO_ASKS;
    const here = (ask: RoofAsk) => on === null || ask.on === on;
    const kind = panel === null || !panelSized(panel) ? null : panelKindFrom(panel, panel.key);
    const card = { on, changes, keep };
    const kept =
      kind === null ? NOTHING_KEPT : keptOn({ card, document, scene, suns, design }, kind);
    const beside = kept.rows.map(({ row }) => row);
    const asksOf = (lie?: PanelLie) =>
      roofAsksOf(document, choices, lie).map((ask): RoofAsk => {
        const stays = beside.filter((row) => row.on === ask.on);
        return stays.length === 0 ? ask : { ...ask, stays };
      });
    const every = asksOf();
    const asks = every.filter(here);
    const roofs = roofsToLay(document, asks, roofFacts);
    const all = roofsToLay(document, every, roofFacts).filter(({ hold }) => hold !== null);
    // On a roof of sheets or tiles, sloped or level, the panels lie flat in one way alone.
    const flat = roofs.find(({ hold }) => hold !== null && hold !== 'flat_on');
    const lie = asks.find((ask) => ask.on === flat?.roof.id)?.lie ?? PANEL_LIES[0];
    const others = flat === undefined ? [] : PANEL_LIES.filter((one) => one !== lie);
    const lies =
      kind === null
        ? []
        : [lie, ...others].map((one) => ({
            lie: one,
            wanted: layoutWanted(kind, asksOf(one).filter(here)),
          }));
    return { open, kind, roofs, lie, lies, asks, kept, all: all.map(({ roof }) => roof.id) };
  }, [open, document, choices, on, changes, keep, roofFacts, panel, scene, suns, design]);
}
