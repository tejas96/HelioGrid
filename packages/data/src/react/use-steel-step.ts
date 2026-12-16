'use client';
import {
  type Coordinate,
  type FormatPack,
  type History,
  type RoofFacts,
  type RoofScene,
  STEEL_STEP_START,
  type SteelCardNote,
  type SteelOwnSheet,
  type SteelStepEvent,
  type SteelTiedWhy,
  type StepInHand,
  type StudioDocument,
  type StudioSteel,
  type StudioView,
  steelStepAfter,
} from '@heliogrid/domain';
import type { SteelAnswer } from '@heliogrid/domain/studio-kernel';
import { useEffect, useMemo, useReducer } from 'react';
import { panelsCommitOf } from './panels-commit';
import { useSameData, useSameFields } from './same-data';
import { useStableMoves } from './stable-moves';
import type { HeatC } from './steel-acts-of';
import { steelAskStartsOf } from './steel-ask-starts';
import type { SteelDrawn } from './steel-drawn';
import { steelOfferMoves } from './steel-offer-moves';
import type { SteelCardView, SteelPlace, SteelScreen, SteelStorm } from './steel-screen-view';
import { STEEL_PLACES } from './steel-screen-view';
import {
  barOf,
  cardFrameOf,
  cardOf,
  changeOf,
  notesShownOf,
  steelCardShown,
  steelDrawnOf,
  steelNowOf,
  steelSaidOf,
} from './steel-step-shown';
import type { WalkCounted } from './steel-walks-view';
import { useCardOwns } from './use-card-owns';
import { useDesignWalked } from './use-design-walked';
import type { PanelGround } from './use-panel-design';
import { useSettled } from './use-settled';
import { useCardSource, useSteelCard } from './use-steel-card';
import { useSteelFlash } from './use-steel-flash';
import { useSteelFloorDrawn } from './use-steel-floor-drawn';
import { useSteelLegs } from './use-steel-legs';
import { type StepSteels, steelChosen, useSteelMade } from './use-steel-made';
import { useSteelRoofs } from './use-steel-roofs';
import { useSteelRows } from './use-steel-rows';
import { useStepSizes } from './use-steel-sizes';
import { useSteelTurn } from './use-steel-turn';
import { useSteelViews } from './use-steel-views';
import { useSteelWalks } from './use-steel-walks';

/** What the Structure step reads of the studio it stands in (`T-M05-005`). */
export interface SteelInput {
  readonly designId: string;
  readonly document: StudioDocument | null;
  readonly latest: { readonly current: History<StudioDocument> | null };
  readonly change: (next: History<StudioDocument>) => boolean;
  readonly setFull: (full: boolean) => void;
  /** The Structure step is in hand. */
  readonly here: boolean;
  readonly editable: boolean;
  readonly facts: RoofFacts;
  readonly formats: FormatPack;
  readonly latitude: number;
  /** The roofs as the 3D draws them: a walkway stands on their floors. */
  readonly scene: RoofScene;
  readonly view: StudioView;
  readonly see: (view: StudioView) => void;
  readonly toStep: (step: StepInHand) => boolean;
  /** The code's wind of the place, each band in km/h; `null` where the site's weather does not say it. */
  readonly windKmh: readonly number[] | null;
  /** Block feet start tied into the slab, and why; `null`: they start plain. */
  readonly tied: SteelTiedWhy | null;
  /**
   * The storm facts the feet start from are not in yet: still asked, or the weather could not be read
   * (`retry` asks again); `null` once they are. The card says so: plain feet are never a silent start.
   */
  readonly storm: SteelStorm | null;
  /** The design's pin: a row's height is read with the winter sun of its place. */
  readonly pin: Coordinate | null;
  /** The coldest night and the hottest air of the place; `null` while its weather does not say them. */
  readonly heat: HeatC | null;
  /** What the Panels step's layout stands on: the card's turned count is laid on it (`R19`). */
  readonly ground: PanelGround | null;
}

/** The design's own steel as the step's lists read it. */
export interface SteelOwnSaid {
  readonly answer: SteelAnswer | null;
  readonly notes: readonly SteelCardNote[];
  /** Each walkway's count, by its number. */
  readonly walks: readonly WalkCounted[];
  /** The kilos raised walkways put on their carrying legs' feet, by the leg's bar. */
  readonly loads: ReadonlyMap<number, number>;
}

/** "Making the steel…" says itself only once the maker takes longer than this. */
const MAKING_SAID_MS = 400;
/**
 * What the studio's steel adds round the step: the weather, what changed while away, own frames, the
 * engineer's list, and what holds the foot once all of them are in.
 */
type SteelAround = 'weather' | 'follow' | 'frames' | 'engineer' | 'held' | 'footOpen';
const NO_NOTES: readonly SteelCardNote[] = [];

/** A place on the bar: Sizes turns the marks on or off; each other place opens its own view at the foot. */
function placeOpened(dispatch: (event: SteelStepEvent) => void, place: SteelPlace) {
  if (place === 'sizes') dispatch({ type: 'sizes' });
  else if (place === 'weather') dispatch({ type: 'open_weather' });
  else dispatch({ type: 'open_view', view: place });
}

/** The design's own steel as the maker made it; `undefined` while the card stands or it is not in. */
function ownAnswerOf(steels: StepSteels, cardShown: boolean) {
  const got = cardShown ? undefined : steels.answers.get('steel');
  return got === undefined || got === 'failed' ? null : got;
}

/** The frame looked at on the card: the open line's pick, else the first line's. */
const lookedOf = (card: SteelCardView | null) =>
  card?.open?.picked ?? card?.lines[0]?.picked ?? null;

/** The frame a design's steel was chosen as; `null` with none chosen. */
const chosenOf = (document: StudioDocument | null, steel: StudioSteel | null) =>
  steel === null || !steelChosen(document) ? null : cardFrameOf(steel);

/** The Structure step: its view, what the 3D draws, and its acts. The yes is one Undo step. */
export function useSteelStep(input: SteelInput): {
  readonly screen: Omit<SteelScreen, SteelAround>;
  readonly drawn: Omit<SteelDrawn, 'weather' | 'lit'>;
  /**
   * The design's own steel as the maker answered it, its notes, each walkway's count and the kilos
   * raised walkways put on their legs' feet: what the step's lists read.
   */
  readonly own: SteelOwnSaid;
} {
  const { document, here, editable, formats } = input;
  const [state, dispatch] = useReducer(steelStepAfter, STEEL_STEP_START);
  const steel = document?.steel ?? null;
  const rows = document?.panels?.rows;
  const cardShown = steelCardShown({ here, editable, document, state });
  const { tied } = input;
  const { source, makers } = useCardSource({ ...input, here, editable, spanM: state.spanM });
  const kits = source.makers;
  const { picks, ownPicks } = state;
  const offered = useSteelCard({ ...source, cardShown, picks, ownPicks });
  const owns = useCardOwns({
    ...{ document, offered, picks, scene: input.scene, facts: input.facts },
    ...{ rule: formats.steel.edgeStrip, windKmh: input.windKmh },
  });
  const steels = useSteelMade({ ...input, here, offers: offered.offers, tries: state.tries });
  const now = steelNowOf(steels, cardShown);
  const making = useSettled(now.waiting || null, MAKING_SAID_MS) === true;

  // Into the step, the view is 3D: the steel has no other.
  // biome-ignore lint/correctness/useExhaustiveDependencies: only as the step is taken in hand
  useEffect(() => {
    if (here && input.view === 'top') input.see('3d');
  }, [here]);
  // An Undo or a Redo lets go of a picked part: the part its place names may be gone or another one.
  useDesignWalked(input.latest, document, () => dispatch({ type: 'walked' }));

  const { declined } = state;
  const said = useSameData(steelSaidOf({ here, document, declined, cardShown, now, making }));
  const { own } = steels;
  const shown = { document, steels, said, cardShown, firstIn: now.cardIn };
  const starts = useMemo(() => steelAskStartsOf(formats.steel), [formats.steel]);
  const offeredCard = useSameData(
    cardOf(shown, {
      lines: offered.lines,
      ...owns,
      open: state.line,
      windKmh: input.windKmh,
      tied,
      storm: input.storm?.kind ?? null,
      starts,
      makers: { ...kits, read: makers.read },
      change: changeOf(document, steels, state.spanM),
    }),
  );
  const turned = useSteelTurn({
    ...{ ground: input.ground, document, card: offeredCard },
    commit: panelsCommitOf(input, 'panels'),
  });
  const { card } = turned;
  const bar = useSameData(here ? barOf(shown) : null);
  const foot = here ? state.foot : null;
  const notes = useSameData(notesShownOf(foot, steels));
  const more = useSameData(foot?.kind === 'more' ? { notes: own?.notes.length ?? 0 } : null);
  const hasPanels = (rows?.length ?? 0) > 0;
  const commit = panelsCommitOf(input, 'steel');
  const latest = () => input.latest.current?.present ?? null;
  const ownGot = ownAnswerOf(steels, cardShown);
  const flash = useSteelFlash(here, ownGot, steels.fresh, document);
  const walks = useSteelWalks({
    ...{ here, editable, foot, dispatch, document, commit, cardShown },
    ...{ facts: input.facts, formats, scene: input.scene, latitude: input.latitude },
    made: ownGot?.made ?? null,
  });
  const sized = useStepSizes({
    ...{ here, state, dispatch, cardShown, answers: steels.answers, document, editable, commit },
    latest: input.latest,
    loads: walks.loads,
  });
  const { views } = useSteelViews({
    ...{ designId: input.designId, foot, dispatch, document, steels, editable },
    ...{ facts: input.facts, formats, latitude: input.latitude },
    commitSteel: commit,
    commitPanels: panelsCommitOf(input, 'panels'),
    walks: walks.counted,
  });
  const roofs = useSteelRoofs({
    ...{ here, state, dispatch, document, latest, editable, source, makers },
    history: input.latest,
    scene: input.scene,
    own: ownGot,
    atRest: here && foot === null && !cardShown && steelChosen(document),
    commitSteel: commit,
    commitPanels: panelsCommitOf(input, 'panels'),
    toStep: input.toStep,
  });
  const legs = useSteelLegs({
    ...{ here, state, dispatch, editable, commit, document, latest: input.latest, formats },
    ...{ facts: input.facts, pin: input.pin, figures: own, answer: ownGot },
  });
  const floorDrawn = useSteelFloorDrawn(here, document, input.scene, foot);
  const hand = useSteelRows({
    ...{ here, state, dispatch, cardShown, answers: steels.answers, document, editable, commit },
    ...{ latest: input.latest, facts: formats.steel, tied, heat: input.heat },
    ...{ walksLater: walks.screen.later, rods: floorDrawn.rods },
  });
  const moves = useStableMoves({
    ...sized.moves,
    ...steelOfferMoves({
      state,
      dispatch,
      commit,
      source: () => source,
      hasSteel: () => steelChosen(latest()),
      cardAlone: () => cardShown && state.foot === null,
      // The first walkway offer stands by itself at the foot: the way back is its *Not now*.
      offerAlone: () =>
        state.foot === null && walks.screen.open !== null ? walks.screen.moves.notNow : null,
      toStep: input.toStep,
      openPlace: (place) => placeOpened(dispatch, place),
    }),
    cardSpan: (metres: number | null) => dispatch({ type: 'card_span', metres }),
    turnRows: turned.turn,
    turnAgain: turned.again,
    weatherAgain: () => {
      if (input.storm?.kind === 'failed') input.storm.retry();
    },
    openOwn: (part: SteelOwnSheet) => dispatch({ type: 'open_own', part }),
  });
  const screen = useSameFields<Omit<SteelScreen, SteelAround>>({
    here,
    ...{ foot, card, bar, more, notes, said, editable, moves },
    // No steel chosen after ×, or steel that could not be made: either waits for a look.
    toCheck: (hasPanels && !steelChosen(document) && declined) || said?.kind === 'failed' ? 1 : 0,
    places: STEEL_PLACES,
    ...{ sizesOn: sized.on, sizes: sized.sizes, number: sized.number, views },
    roofs: roofs.roofs,
    walks: walks.screen,
    legs,
    hand,
    flash,
  });
  const { answers } = steels;
  const { acts } = hand;
  const zones = useMemo(
    () => (acts?.kind === 'purlin' ? { row: acts.row, zones: acts.zones } : null),
    [acts],
  );
  const frame = cardShown ? lookedOf(card) : chosenOf(document, steel);
  const drawn = useMemo(
    () => ({
      ...steelDrawnOf(here, answers, frame, cardShown),
      walks: walks.drawn,
      zones,
      taps: roofs.taps,
      ...floorDrawn,
    }),
    [here, answers, frame, cardShown, walks.drawn, zones, roofs.taps, floorDrawn],
  );
  const notesOwn = own?.notes ?? NO_NOTES;
  const ownSaid = { answer: ownGot, notes: notesOwn, walks: walks.counted, loads: walks.loads };
  return { screen, drawn, own: ownSaid };
}
