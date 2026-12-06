'use client';
import type { TranslatedText } from '@heliogrid/contracts';
import type { PassingMessage, SteadyStudio, StudioEditing } from '@heliogrid/data/react';
import type {
  FocusParts,
  MeasurementSystem,
  NoWallWhy,
  RoofBar,
  StudioView,
} from '@heliogrid/domain';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import type { useFormat } from '@heliogrid/ui';
import type { ReactNode } from 'react';
import { type FootSign, lineUpNote } from './line-up-bar-message';
import { objectsCandidate } from './objects-bar-note';
import { roofsMoment } from './roof-bar-status';
import { roofWordsShown } from './roof-words-shown';
import { StudioKindChips } from './StudioKindChips';
import { RoundChip } from './StudioRoofCurves';
import { siteBarMessage } from './site-bar-message';

/** The message's one act, when it has its own: an act already on the screen is never repeated. */
export interface BarAct {
  readonly label: TranslatedText;
  readonly onPress: () => void;
}

/**
 * The one message the bar shows (`T-M05-002`): a sign by its tone, one short line, chips when it
 * asks a choice, its one act, and × — which also does what closing means for it (Skip the stairs,
 * the picture checked). An info line with nothing to press goes by itself.
 */
export interface BarView extends PassingMessage {
  readonly line: TranslatedText;
  readonly chips: ReactNode | null;
  readonly act: BarAct | null;
  /** What × does besides hiding the message; `null` when it only hides it. */
  readonly onClose: (() => void) | null;
  /** ×'s spoken name when it does more than close (Skip); `null`: Close. */
  readonly closeLabel: TranslatedText | null;
  /** The mark in place of the tone's glyph: a check, or Match a corner's step; `null`: the tone's. */
  readonly sign: FootSign | null;
  /**
   * `false` for a note that says why nothing can be changed (someone saved first, the lead is
   * closed): it has no ×, so the one reason is never hidden while every edit is refused.
   */
  readonly closable: boolean;
}

export interface BarFacts {
  readonly studio: SteadyStudio;
  readonly view: StudioView;
  readonly units: MeasurementSystem;
  readonly words: StudioCanvasWords;
  readonly format: ReturnType<typeof useFormat>;
  /** The corner held is crowded by another on the screen. */
  readonly crowded: boolean;
  /** Focus mode's bar: the message whole, its words alone, or none. */
  readonly part: FocusParts['bottomBar'];
  /** Where another roof takes the picked roof's side (`RoofStatusFacts`). */
  readonly noWall: NoWallWhy | null;
  /** The street photo's hint shows at the foot: the start hint waits for it. */
  readonly road: boolean;
}

type Candidate = Pick<BarView, 'tone' | 'line'> &
  Partial<Pick<BarView, 'chips' | 'act' | 'onClose' | 'closeLabel' | 'closable' | 'sign'>> & {
    /**
     * `false`: a line that holds a job in hand, or waits to be read, never goes by itself. `true`
     * on a line with an act: the act is also on the screen elsewhere, so the line goes by itself.
     */
    readonly fades?: boolean;
  };

/**
 * Each thing said is a new object from the studio, so the same words said again — the same
 * refusal after × — are a new message and show again.
 */
const SAID_AT = new WeakMap<object, number>();
let saidCount = 0;

function saidId(said: object | null): number {
  if (said === null) return 0;
  const known = SAID_AT.get(said);
  if (known !== undefined) return known;
  saidCount += 1;
  SAID_AT.set(said, saidCount);
  return saidCount;
}

function message(tag: string, candidate: Candidate): BarView {
  const act = candidate.act ?? null;
  const chips = candidate.chips ?? null;
  return {
    key: `${tag}:${candidate.line}`,
    tone: candidate.tone,
    line: candidate.line,
    chips,
    act,
    onClose: candidate.onClose ?? null,
    closeLabel: candidate.closeLabel ?? null,
    closable: candidate.closable ?? true,
    sign: candidate.sign ?? null,
    asks: act !== null || chips !== null,
    stays: candidate.fades === false,
    actElsewhere: candidate.fades === true,
  };
}

/** The stairs' moment, at rest with nothing else to say (board 7): the ask, or a line. */
function stairsMessage(bar: Extract<RoofBar, { kind: 'roofs' }>, facts: BarFacts): BarView | null {
  const { studio, words } = facts;
  const moment = studio.stairsMoment;
  // The question waits until nothing is in hand: no drag, no length, no roof picked.
  const quiet =
    bar.said === null &&
    bar.live === null &&
    !bar.sizing &&
    bar.picked === null &&
    studio.job === 'looking';
  if (moment === null || !quiet || facts.view !== 'top') return null;
  if (moment === 'ask') {
    return message('stairs', {
      tone: 'info',
      line: words.stairsAsk,
      act: { label: words.stairsPlace, onPress: studio.moves.placeStairs },
      // Closing the question is the Skip it held.
      onClose: studio.moves.skipStairs,
      closeLabel: words.stairsSkip,
    });
  }
  // Tapping an edge and moving the mark are a job in hand; a guessed place is said and goes.
  return message('stairs', {
    tone: 'info',
    line: words.stairsLine(moment),
    fades: moment === 'guessed',
  });
}

/** With a roof: a roof just closed asks its kind, with its chips; else a moment's words. */
function roofsMessage(bar: Extract<RoofBar, { kind: 'roofs' }>, facts: BarFacts): BarView | null {
  const { words, format, units, studio, view } = facts;
  const shown = roofWordsShown(format, units, studio.startHeightM, studio.roofNames);
  const line = view === 'top' ? studio.kindLine : null;
  const kind = line === null ? null : words.kindLine(line, shown);
  if (kind !== null) {
    return message('kind', {
      tone: 'info',
      line: kind.line,
      chips: (
        <>
          <StudioKindChips
            name={kind.chipsName}
            chips={kind.chips}
            onChoose={studio.moves.chooseKind}
          />
          <RoundChip studio={studio} words={words} />
        </>
      ),
    });
  }
  // A roof just closed alone, its taps on one circle: the line offers Round (the plan's 4.4).
  if (view === 'top' && studio.roundOffer !== null && bar.said?.kind === 'closed') {
    return message('kind', {
      tone: 'info',
      line: words.roofLine(bar.said, false, shown) ?? words.round,
      chips: <RoundChip studio={studio} words={words} />,
    });
  }
  const stairs = stairsMessage(bar, facts);
  if (stairs !== null) return stairs;
  const moment = roofsMoment(bar, facts, shown);
  if (moment === null) return null;
  // A refusal, live or just said, is an error; it stays while it holds. A drag, or a length in the
  // box, is a job in hand: its line stays while it lasts.
  const dragging = studio.job === 'dragging' || studio.job === 'moving';
  const inHand = bar.live !== null || bar.sizing || dragging;
  return message(`roofs-${saidId(bar.said)}`, {
    tone: bar.bad || bar.live !== null ? 'error' : 'info',
    line: moment,
    fades: !inHand && !bar.bad,
  });
}

/**
 * Before a roof: how to draw one, for an editor with a picture; with no picture, why, and the way
 * in by typing the size; and what was said when the last roof was just deleted.
 */
function startMessage(facts: BarFacts, editor: boolean): BarView | null {
  const { words, studio, format, units } = facts;
  const { picture, bar } = studio;
  const said = bar?.kind === 'start' ? bar.said : null;
  if (said !== null) {
    const deleted = words.roofLine(
      said,
      false,
      roofWordsShown(format, units, studio.startHeightM, studio.roofNames),
    );
    if (deleted !== null) return message(`start-${saidId(said)}`, { tone: 'info', line: deleted });
  }
  if (picture.kind !== 'none') {
    // An empty design: the pencil alone does not say what to do. Its own act is on the screen, so
    // the line has none; it stays until drawing starts. While the street photo's own hint shows at
    // the foot, this one waits: one note at a time.
    if (!editor || bar?.kind !== 'start' || facts.road) return null;
    return message('start-hint', { tone: 'info', line: words.startHint, fades: false });
  }
  // The pencil is the one door to drawing (E042); with no picture, typing the size is the way in.
  return message('no-picture', {
    tone: picture.reason === 'picked' ? 'info' : 'warning',
    line: words.noPictureWhy(picture.reason),
    act: { label: words.typeSize, onPress: studio.moves.typeSize },
  });
}

/** The notes that were over the canvas: someone saved first, the lead is closed, a newer picture. */
function noteMessages(facts: BarFacts): BarView[] {
  const { studio, words, format } = facts;
  const { saving, moves } = studio;
  const notes: BarView[] = [];
  if (saving.kind === 'saved-first') {
    notes.push(
      message('saved-first', {
        tone: 'warning',
        line: words.savedFirst(saving.savedBy?.name ?? null, format.clockAt(saving.savedAt)),
        act: { label: words.openTheirs, onPress: moves.openTheirs },
        closable: false,
      }),
    );
  }
  if (saving.kind === 'closed') {
    // × only puts it away: the head's mark still says the design is view only (owner, 29 Nov).
    notes.push(message('closed', { tone: 'warning', line: words.closed }));
  }
  // A change refused for the save's size, in the Roof step (the Objects step says it in its note).
  const full = { tone: 'warning', line: words.designFull, onClose: moves.closeFull } as const;
  if (studio.designFull && !studio.objects.here) notes.push(message('design-full', full));
  if (studio.pictureUpdated) {
    // Closing it is the Checked it held.
    notes.push(
      message('picture-updated', {
        tone: 'info',
        line: words.pictureUpdated,
        onClose: moves.pictureChecked,
        fades: false,
      }),
    );
  }
  if (studio.magnetRefused) {
    notes.push(
      message('magnet', {
        tone: 'error',
        line: words.magnetNotSaved,
        act: { label: words.tryAgain, onPress: moves.retryMagnet },
      }),
    );
  }
  return notes;
}

/** A reader who may not change the design, or focus mode's words alone: nothing to press. */
function wordsOnly(messages: readonly BarView[]): BarView[] {
  return messages.map((shown) => ({
    ...shown,
    act: null,
    chips: null,
    onClose: null,
    closeLabel: null,
    asks: false,
  }));
}

/** The Objects step's one note (`objects-bar-note.tsx`), or none. */
function objectsMessage(facts: BarFacts): BarView | null {
  const candidate = objectsCandidate(facts.studio, facts.words, (metres) =>
    facts.format.roofHeight(metres, facts.units),
  );
  return candidate === null ? null : message('objects', candidate);
}

/**
 * The messages for the studio as it stands — none when there is nothing to say, and then the bar
 * is not there; the bar shows the worst. A reader who may not change the design, and focus mode's
 * words alone, get the words with nothing to press.
 */
export function barMessagesOf(editing: StudioEditing, facts: BarFacts): BarView[] {
  const { studio, words } = facts;
  if (facts.part === 'hidden') return [];
  const { bar } = studio;
  const { say, sayWaits } = studio.own;
  const moment =
    say !== null
      ? message('own', { tone: 'info', line: words.ownSay(say), fades: !sayWaits })
      : studio.objects.here
        ? objectsMessage(facts)
        : bar?.kind === 'roofs'
          ? roofsMessage(bar, facts)
          : startMessage(facts, editing.kind === 'editor');
  // A question in hand (a new roof's kind, the stairs) keeps the bar: the site's own question
  // waits, and shows once it is answered.
  const site =
    moment?.asks === true
      ? null
      : siteBarMessage(studio, words, facts.format, editing.kind === 'editor');
  // The line-up's note on the straight-down picture, said once; Match a corner's two steps.
  const lined = lineUpNote(studio, words, editing);
  const messages = [
    ...noteMessages(facts),
    ...(lined === null ? [] : [message(lined.tag, lined)]),
    ...(moment === null ? [] : [moment]),
    ...(site === null ? [] : [message(site.tag, site)]),
  ];
  if (editing.kind === 'editor' && facts.part !== 'status') return messages;
  return wordsOnly(messages);
}

/**
 * While a job holds the foot (drawing, the size card, a roof's sheet), only what must not wait is
 * said, above it: someone saved first, the lead is closed, a pick that did not save.
 */
export function alertMessagesOf(editing: StudioEditing, facts: BarFacts): BarView[] {
  const alerts = noteMessages(facts).filter((shown) => shown.tone !== 'info');
  return editing.kind === 'editor' ? alerts : wordsOnly(alerts);
}
