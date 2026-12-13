'use client';
import {
  PANEL_LIES,
  type PanelKind,
  type PanelLie,
  type PanelsStepState,
  type RoofFacts,
  type StudioDocument,
} from '@heliogrid/domain';
import type { RoofAsk } from '@heliogrid/domain/studio-kernel';
import { useMemo } from 'react';
import { type PanelOffered, panelKindFrom, panelSized } from './panel-kind-of';
import { type RoofToLay, roofAsksOf, roofsToLay } from './panels-asks';
import { type LayoutWanted, layoutWanted } from './use-panel-layouts';

/** What the card asks the panel maths for. */
export interface CardAsks {
  readonly open: boolean;
  readonly kind: PanelKind | null;
  readonly roofs: readonly RoofToLay[];
  /** How a flat roof's rows lie now. */
  readonly lie: PanelLie;
  /** Each way a flat roof's rows may lie, the one picked first; one alone where every roof slopes. */
  readonly lies: readonly { readonly lie: PanelLie; readonly wanted: LayoutWanted }[];
  readonly asks: readonly RoofAsk[];
}

const NO_ASKS: CardAsks = {
  open: false,
  kind: null,
  roofs: [],
  lie: PANEL_LIES[0],
  lies: [],
  asks: [],
};

/** The layouts the open card needs, the picked one first. */
export function useCardAsks(input: {
  readonly state: PanelsStepState;
  readonly document: StudioDocument | null;
  readonly roofFacts: RoofFacts;
  readonly panel: PanelOffered | null;
}): CardAsks {
  const { state, document, roofFacts, panel } = input;
  const open = state.foot !== null && (state.foot.kind === 'card' || state.foot.from === 'card');
  const { choices, on } = state.card;
  return useMemo(() => {
    if (!open || document === null) return NO_ASKS;
    const here = (ask: RoofAsk) => on === null || ask.on === on;
    const asks = roofAsksOf(document, choices).filter(here);
    const roofs = roofsToLay(document, asks, roofFacts);
    const kind =
      panel === null || !panelSized(panel) ? null : panelKindFrom(panel, undefined, panel.key);
    const flat = roofs.find((roof) => !roof.sloped && roof.hold !== null);
    const lie = asks.find((ask) => ask.on === flat?.roof.id)?.lie ?? PANEL_LIES[0];
    const others = flat === undefined ? [] : PANEL_LIES.filter((one) => one !== lie);
    const lies =
      kind === null
        ? []
        : [lie, ...others].map((one) => ({
            lie: one,
            wanted: layoutWanted(kind, roofAsksOf(document, choices, one).filter(here)),
          }));
    return { open, kind, roofs, lie, lies, asks };
  }, [open, document, choices, on, roofFacts, panel]);
}
