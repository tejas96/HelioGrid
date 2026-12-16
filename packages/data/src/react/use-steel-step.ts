'use client';
import {
  type Coordinate,
  type FormatPack,
  type History,
  type RoofFacts,
  type RoofScene,
  STEEL_STEP_START,
  type SteelCardNote,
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
import { type CardInput, PICKED, steelAskStartsOf, steelCardOf } from './steel-card-of';
import type { SteelDrawn } from './steel-drawn';
import { steelOfferMoves } from './steel-offer-moves';
import type { SteelCardView, SteelPlace, SteelSaid, SteelScreen } from './steel-screen-view';
import { steelBarOf } from './steel-shown';
import {
  cardFrameOf,
  notesShownOf,
  steelCardShown,
  steelDrawnOf,
  steelNowOf,
  steelSaidOf,
} from './steel-step-shown';
import { useSettled } from './use-settled';
import { useCardSource, useSteelCard } from './use-steel-card';
import { useSteelLegs } from './use-steel-legs';
import { type StepSteels, steelChosen, useSteelMade } from './use-steel-made';
import { useSteelRoofs } from './use-steel-roofs';
import { useSteelRows } from './use-steel-rows';
import { useStepSizes } from './use-steel-sizes';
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
  /** Block feet start tied into the slab, and why; `null`: they start plain (§7.1). */
  readonly tied: SteelTiedWhy | null;
  /** The design's pin: a row's height is read with the winter sun of its place. */
  readonly pin: Coordinate | null;
  /** The coldest night and the hottest air of the place; `null` while its weather does not say them. */
  readonly heat: HeatC | null;
}

/** "Making the steel…" says itself only once the maker takes longer than this (`M01`). */
const MAKING_SAID_MS = 400;
/** The bar's places whose screens are there; a later screen adds its own. */
const PLACES_SHOWN: readonly SteelPlace[] = ['sizes', 'parts', 'plan', 'weather'];
/** What the studio's steel adds round the step: the weather, what changed while away, own frames, the engineer's list. */
type SteelAround = 'weather' | 'follow' | 'frames' | 'engineer';
const NO_NOTES: readonly SteelCardNote[] = [];

interface Shown {
  /** The card's first steel is in: before it the foot stays quiet, then says it is making (`M01`). */
  readonly firstIn: boolean;
  readonly document: StudioDocument | null;
  readonly steels: StepSteels;
  readonly said: SteelSaid | null;
  readonly cardShown: boolean;
}

/** The card, once nothing else is said in its place. */
function cardOf(
  { document, steels, said, cardShown, firstIn }: Shown,
  card: Omit<CardInput, 'document' | 'offers' | 'figures'>,
) {
  const { offers, tiles } = steels;
  if (!cardShown || !firstIn || said !== null || offers === null || document === null) return null;
  return steelCardOf({ ...card, document, offers, figures: tiles });
}

/**
 * The bar at rest: the steel there is, with nothing over it. Just after the yes the card's figures of
 * the same picks stand in, quiet, until the design's own steel is made.
 */
function barOf({ document, steels, said, cardShown }: Shown) {
  const steel = document?.steel;
  if (steel === undefined || !steelChosen(document) || said !== null || cardShown) return null;
  const coming = !steels.fresh || !steels.answers.has('steel');
  const figures = steels.own ?? steels.tiles.get(PICKED) ?? null;
  return steelBarOf(steel, figures, coming, 'done');
}

/** A place on the bar: Sizes turns the marks on or off; each other place opens its own view at the foot. */
function placeOpened(dispatch: (event: SteelStepEvent) => void, place: SteelPlace) {
  if (place === 'sizes') dispatch({ type: 'sizes' });
  else if (place === 'weather') dispatch({ type: 'open_weather' });
  else dispatch({ type: 'open_view', view: place });
}

/** What `StudioSteelFoot` draws holds the foot: any part shown, or any open; else the bar holds it. */
const footHeld = (parts: readonly unknown[], open: readonly boolean[], also: boolean): boolean =>
  also || open.some(Boolean) || parts.some((part) => part !== null);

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
  /** The design's own steel as the maker answered it, and its notes: what the step's lists read. */
  readonly own: { readonly answer: SteelAnswer | null; readonly notes: readonly SteelCardNote[] };
} {
  const { document, here, editable, formats } = input;
  const [state, dispatch] = useReducer(steelStepAfter, STEEL_STEP_START);
  const steel = document?.steel ?? null;
  const rows = document?.panels?.rows;
  const cardShown = steelCardShown({ here, editable, document, state });
  const { tied } = input;
  const { source, makers } = useCardSource({ ...input, here, editable });
  const kits = source.makers;
  const offered = useSteelCard({ ...source, cardShown, picks: state.picks });
  const steels = useSteelMade({ ...input, here, offers: offered.offers, tries: state.tries });
  const now = steelNowOf(steels, cardShown);
  const making = useSettled(now.waiting || null, MAKING_SAID_MS) === true;

  // Into the step, the view is 3D: the steel has no other (§13).
  // biome-ignore lint/correctness/useExhaustiveDependencies: only as the step is taken in hand
  useEffect(() => {
    if (here && input.view === 'top') input.see('3d');
  }, [here]);

  const { declined } = state;
  const said = useSameData(steelSaidOf({ here, document, declined, cardShown, now, making }));
  const { own } = steels;
  const shown = { document, steels, said, cardShown, firstIn: now.cardIn };
  const starts = useMemo(() => steelAskStartsOf(formats.steel), [formats.steel]);
  const card = useSameData(
    cardOf(shown, {
      lines: offered.lines,
      picks: state.picks,
      open: state.line,
      windKmh: input.windKmh,
      tied,
      starts,
      makers: kits,
    }),
  );
  const bar = useSameData(here ? barOf(shown) : null);
  const foot = here ? state.foot : null;
  const notes = useSameData(notesShownOf(foot, steels));
  const more = useSameData(foot?.kind === 'more' ? { notes: own?.notes.length ?? 0 } : null);
  const hasPanels = (rows?.length ?? 0) > 0;
  const commit = panelsCommitOf(input, 'steel');
  const sized = useStepSizes({
    ...{ here, state, dispatch, cardShown, answers: steels.answers, document, editable, commit },
    latest: input.latest,
  });
  const { views, open: viewOpen } = useSteelViews({
    ...{ designId: input.designId, foot, dispatch, document, steels, editable },
    ...{ facts: input.facts, formats, latitude: input.latitude },
    commitSteel: commit,
    commitPanels: panelsCommitOf(input, 'panels'),
  });
  const latest = () => input.latest.current?.present ?? null;
  const ownGot = ownAnswerOf(steels, cardShown);
  const roofs = useSteelRoofs({
    ...{ here, state, dispatch, document, latest, editable, source, makers },
    own: ownGot,
    atRest: here && foot === null && !cardShown && steelChosen(document),
    commitSteel: commit,
    commitPanels: panelsCommitOf(input, 'panels'),
    toStep: input.toStep,
  });
  const walks = useSteelWalks({
    ...{ here, editable, foot, dispatch, document, commit, cardShown },
    ...{ facts: input.facts, formats, scene: input.scene, latitude: input.latitude },
    made: ownGot?.made ?? null,
  });
  const legs = useSteelLegs({
    ...{ here, state, dispatch, editable, commit, document, latest: input.latest, formats },
    ...{ facts: input.facts, pin: input.pin, figures: own, answer: ownGot },
  });
  const hand = useSteelRows({
    ...{ here, state, dispatch, cardShown, answers: steels.answers, document, editable, commit },
    ...{ latest: input.latest, facts: formats.steel, tied, heat: input.heat },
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
      toStep: input.toStep,
      openPlace: (place) => placeOpened(dispatch, place),
    }),
    openOwn: (part: 'frames' | 'engineer') => dispatch({ type: 'open_own', part }),
  });
  const screen = useSameFields<Omit<SteelScreen, SteelAround>>({
    here,
    // What `StudioSteelFoot` draws holds the foot; the bar and the lines with no steel are the bar's.
    footOpen:
      here &&
      footHeld(
        [card, more, notes, roofs.roofs.feet],
        [
          ...[said?.kind === 'failed', foot?.kind === 'weather', sized.open, viewOpen, roofs.open],
          legs.open,
          hand.open,
          foot?.kind === 'frames' || foot?.kind === 'engineer',
        ],
        walks.open,
      ),
    ...{ foot, card, bar, more, notes, said, editable, moves },
    toCheck: hasPanels && !steelChosen(document) && declined ? 1 : 0,
    places: PLACES_SHOWN,
    ...{ sizesOn: sized.on, sizes: sized.sizes, number: sized.number, views },
    roofs: roofs.roofs,
    walks: walks.screen,
    legs,
    hand,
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
    }),
    [here, answers, frame, cardShown, walks.drawn, zones],
  );
  return { screen, drawn, own: { answer: ownGot, notes: own?.notes ?? NO_NOTES } };
}
