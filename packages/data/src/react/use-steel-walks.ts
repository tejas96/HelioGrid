'use client';
import {
  type FormatPack,
  type RoofFacts,
  type RoofScene,
  type SteelStepEvent,
  type SteelWalk,
  type StructureFoot,
  type StudioDocument,
  type WalkCount,
  type WalkId,
  type WalkOffers,
  type WalkSite,
  walkCountOf,
  walkFaultsOf,
  walkOffersOf,
} from '@heliogrid/domain';
import { roofsWorked, type SteelMade } from '@heliogrid/domain/studio-kernel';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { PanelsCommit } from './panels-commit';
import { useSameData, useSameFields } from './same-data';
import { useStableMoves } from './stable-moves';
import { WALKS_PAGE_START, type WalksPage, walksMovesOf } from './steel-walks-moves';
import type { WalksMovesContext } from './steel-walks-page';
import { walkNumberOf, walksLineOf } from './steel-walks-shown';
import { walkLoadsOf, walkSiteOf } from './steel-walks-site-of';
import { drawnDraftOf, snapOf } from './steel-walks-snap';
import type {
  WalkCounted,
  WalksDrawn,
  WalksLine,
  WalksScreen,
  WalksSheet,
} from './steel-walks-view';
import { useWalksViews } from './use-steel-walks-views';

/**
 * The Structure step's walkways (`T-M05-005`): offered from More, or by
 * themselves once with the first steel on a sheet, a cover, a fragile roof or tall frames; each one's
 * choices, drawn by hand, its ends and corners pulled; the line at the top. The roofs are read for them
 * only while they are needed.
 */

/** A first offer stands by itself only where no one may walk without a walkway. */
const FIRST_LOOKS = new Set(['sheet', 'cover', 'fragile', 'tall', 'tiles']);

/** The first offer is asked: the step at rest for a person who may change it, steel and no walkway, not put aside. */
const firstAskedOf = (open: boolean, document: StudioDocument | null, declined: boolean): boolean =>
  open && document?.steel !== undefined && document.steel.walks.length === 0 && !declined;

/** The offer holds the foot by itself: paths to offer, on a roof no one may walk without one. */
const offersOwnFoot = (offers: WalkOffers | null): boolean =>
  offers !== null && offers.offers.length > 0 && FIRST_LOOKS.has(offers.look);

export interface WalksInput {
  readonly here: boolean;
  readonly editable: boolean;
  readonly foot: StructureFoot | null;
  readonly dispatch: (event: SteelStepEvent) => void;
  readonly document: StudioDocument | null;
  readonly commit: PanelsCommit;
  readonly facts: RoofFacts;
  readonly formats: FormatPack;
  readonly scene: RoofScene;
  readonly latitude: number;
  readonly made: SteelMade | null;
  /** The card stands: nothing else is offered over it. */
  readonly cardShown: boolean;
}

/** The walkways' counts, each by its id, and their faults. */
function useWalkChecks(
  site: WalkSite | null,
  document: StudioDocument | null,
  facts: FormatPack['steel'],
) {
  const walks = document?.steel?.walks;
  const counts = useMemo(() => {
    const out = new Map<WalkId, WalkCount>();
    if (site === null) return out;
    const { build } = facts.walkway;
    const each = {
      build,
      sections: facts.sections,
      barM: facts.bar.m,
      screwsEach: facts.sheetRail.screws,
    };
    for (const walk of walks ?? [])
      out.set(walk.id, walkCountOf(walk, { ...each, legs: site.legs, guards: site.guards }));
    return out;
  }, [site, walks, facts]);
  const faults = useMemo(() => {
    if (site === null) return [];
    const { rule, build } = facts.walkway;
    return walkFaultsOf(walks ?? [], counts, {
      site,
      rule,
      build,
      headRoomM: facts.rules.headRoomM,
    });
  }, [site, walks, counts, facts]);
  return { counts, faults };
}

/** The roofs as a walkway meets them, read only while the walkways need them (`document` given). */
function useWalkSite(
  document: StudioDocument | null,
  read: {
    readonly facts: RoofFacts;
    readonly latitude: number;
    readonly made: SteelMade | null;
    readonly steelFacts: FormatPack['steel'];
  },
): WalkSite | null {
  const { facts, latitude, made, steelFacts } = read;
  return useMemo(() => {
    if (document === null) return null;
    const worked = roofsWorked(document, facts, latitude);
    const tallLowM = steelFacts.walkway.build.tallLowM;
    return walkSiteOf({ document, facts, worked, made, edgeStrip: steelFacts.edgeStrip, tallLowM });
  }, [document, facts, latitude, made, steelFacts]);
}

/** The paths offered, worked out only while they are asked for (`site` given). */
function useWalkOffers(
  site: WalkSite | null,
  facts: FormatPack['steel'],
  steel: StudioDocument['steel'],
): WalkOffers | null {
  return useMemo(() => {
    if (site === null || steel === undefined) return null;
    const { walkway, cleaningReachM: reachM, rules, clearM } = facts;
    return walkOffersOf({
      ...{ site, walkway, reachM, headRoomM: rules.headRoomM, clearM: clearM.person },
      ...{ use: steel.use, walks: steel.walks },
    });
  }, [site, facts, steel]);
}

/** The walkways' acts, made once, each reaching the newest render. */
function useWalkMoves(c: {
  readonly page: WalksPage;
  readonly setPage: (change: (page: WalksPage) => WalksPage) => void;
  readonly input: WalksInput;
  readonly site: WalkSite | null;
  readonly offered: WalksMovesContext['offered'];
  readonly footOpen: boolean;
  readonly line: WalksLine | null;
  readonly editable: boolean;
  readonly facts: FormatPack['steel'];
}) {
  const { site, facts, input } = c;
  const { document, scene } = input;
  const use = document?.steel?.use;
  const pulled = useRef<WalksPage['pulling']>(null);
  const snap = useMemo(
    () => (site === null ? null : snapOf(site, scene, document, facts, use)),
    [site, scene, document, facts, use],
  );
  return useStableMoves(
    walksMovesOf({
      ...{
        page: c.page,
        set: c.setPage,
        pulled,
        dispatch: input.dispatch,
        commit: input.commit,
        document,
        scene,
      },
      ...{
        facts,
        site,
        offered: c.offered,
        footOpen: c.footOpen,
        line: c.line,
        editable: c.editable,
      },
      drawnDraft: (on, points) =>
        site === null ? null : drawnDraftOf({ site, on, points, facts, use }),
      snapped: (on, at, before) => snap?.(on, at, before) ?? at,
    }),
  );
}

/** The tall rows whose walkway offer waits under All steel. */
const tallRowsOf = (site: WalkSite | null): readonly string[] =>
  (site?.rows ?? []).filter((row) => row.tall).map((row) => row.id);
const NO_ROWS: readonly string[] = [];

/** When the walkways are read, offered and shown: their foot open, the step at rest, the first offer asked. */
function gatesOf(input: WalksInput, page: WalksPage) {
  const { here, editable, document } = input;
  const steel = document?.steel;
  const footOpen = here && input.foot?.kind === 'walks';
  const atRest = here && input.foot === null && !input.cardShown;
  const firstAsked = firstAskedOf(atRest && editable, document, page.declined);
  const anyWalk = (steel?.walks.length ?? 0) > 0;
  return {
    footOpen,
    atRest,
    firstAsked,
    needed: here && steel !== undefined && (footOpen || firstAsked || anyWalk),
    offersWanted: firstAsked || (footOpen && page.sheet?.kind === 'offers'),
    later: page.declined && !anyWalk,
  };
}

export function useSteelWalks(input: WalksInput): {
  readonly screen: WalksScreen;
  readonly drawn: WalksDrawn;
  readonly open: boolean;
  /** Each walkway's count, by its number, for Parts and the engineer's list. */
  readonly counted: readonly WalkCounted[];
  /** The kilos raised walkways put on their carrying legs' feet, by the leg's bar. */
  readonly loads: ReadonlyMap<number, number>;
} {
  const { editable, document, formats, facts, scene, latitude, made } = input;
  const steelFacts = formats.steel;
  const [page, setPage] = useState<WalksPage>(WALKS_PAGE_START);
  const walks = document?.steel?.walks ?? NO_WALKS;
  const gates = gatesOf(input, page);
  const { footOpen, atRest, firstAsked } = gates;
  // The foot opened from More starts at the list, or at the walkway a tap picked; it closes with it.
  useEffect(() => {
    setPage((now) => ({
      ...now,
      sheet: footOpen ? (now.sheet ?? { kind: 'offers' }) : null,
      all: false,
    }));
  }, [footOpen]);
  const site = useWalkSite(gates.needed ? document : null, { facts, latitude, made, steelFacts });
  const offers = useWalkOffers(gates.offersWanted ? site : null, steelFacts, document?.steel);
  const firstShown = firstAsked && offersOwnFoot(offers);
  const sheet: WalksSheet | null = footOpen ? page.sheet : firstShown ? { kind: 'offers' } : null;
  const { counts, faults } = useWalkChecks(site, document, steelFacts);
  const lineOf = atRest && !firstShown;
  const line = useSameData(
    lineOf ? walksLineOf(walks, faults, steelFacts.bandsSource, page.hidden) : null,
  );
  const views = useWalksViews({
    ...{
      here: input.here,
      sheet,
      page,
      document,
      scene,
      site,
      facts: steelFacts,
      offers,
      counts,
      faults,
    },
    first: !footOpen,
  });
  const offered = sheet?.kind === 'offers' ? (offers?.offers ?? NO_OFFERS) : NO_OFFERS;
  const moves = useWalkMoves({
    ...{ page, setPage, input, site, offered, footOpen, line, editable, facts: steelFacts },
  });
  const later = useSameData(gates.later ? tallRowsOf(site) : NO_ROWS);
  const screen = useSameFields<WalksScreen>({
    open: sheet,
    offers: views.offersView,
    one: views.one,
    shape: views.shape,
    drawing: views.drawing,
    line,
    count: walks.length,
    later,
    editable,
    moves,
  });
  const counted = useMemo(
    () =>
      walks.flatMap((walk) => {
        const count = counts.get(walk.id);
        return count === undefined ? [] : [{ number: walkNumberOf(walk.id), count }];
      }),
    [walks, counts],
  );
  const loads = useMemo(
    () =>
      document === null || counts.size === 0
        ? NO_LOADS
        : walkLoadsOf(walks, counts, document, made),
    [walks, counts, document, made],
  );
  return { screen, drawn: views.drawn, open: sheet !== null, counted, loads };
}

const NO_WALKS: readonly SteelWalk[] = [];
const NO_LOADS: ReadonlyMap<number, number> = new Map();
const NO_OFFERS: WalksMovesContext['offered'] = [];
