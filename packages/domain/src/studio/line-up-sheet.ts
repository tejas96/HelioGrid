import type { PictureChoice, PictureStamp, StudioDocument } from './document';
import type { GroundPoint } from './ground';
import type { SiteLineUp } from './site-data';
import { lineUpDragged, lineUpOf } from './site-view';

/**
 * Line up the picture (`T-M05-002`, the RFC "Line up the true-position picture in 2D", board v7):
 * the straight-down picture opens moved by the line-up in force, under the roofs as drawn, and a
 * short sheet fixes it in 2D — a drag, the 10 cm arrows, Compare, Match a corner, Back to
 * automatic. One line-up moves the photo, the LiDAR scan and the heights. This file holds the
 * sheet's state and its rules; the line-up's own are `site-view.ts`.
 */

/** The studio's own line-up: still being read, found, or none it is sure of. */
export type AutomaticLineUp =
  | { readonly kind: 'pending' }
  | { readonly kind: 'found'; readonly lineUp: SiteLineUp }
  | { readonly kind: 'none' };

/** What the picture chip says of the line-up while the straight-down picture shows. */
export type LineUpStatus = 'pending' | 'automatic' | 'by_hand' | 'not_lined_up';

/** Match a corner: a tap on the photo's corner, then on the same corner of the lines. */
export type LineUpMatch =
  | { readonly step: 'photo' }
  | { readonly step: 'lines'; readonly onPhoto: GroundPoint };

/** The last thing a hand did, which the sheet's line names. */
export type LineUpHand = 'moved' | 'matched';

export interface LineUpSheet {
  readonly open: boolean;
  /** How much of the straight-down photo shows over the sky picture: 1 the photo alone. */
  readonly compare: number;
  readonly match: LineUpMatch | null;
  readonly hand: LineUpHand | null;
  /** The note that says the studio lined the photo up is put away, for this opening. */
  readonly noteShut: boolean;
  /**
   * Done asked Back or Stay (RFC "Finish the line-up"): the picture Back returns to; `null` with no
   * question. The lines stay where they are drawn whichever is picked.
   */
  readonly finish: PictureChoice | null;
  /** Line up from the Picture menu: the sheet opens once the straight-down photo shows. */
  readonly opening: boolean;
}

export const LINE_UP_SHEET_START: LineUpSheet = {
  open: false,
  compare: 1,
  match: null,
  hand: null,
  noteShut: false,
  finish: null,
  opening: false,
};

/** Compare's step, as a share. */
export const LINE_UP_COMPARE_STEP = 0.05;

export type LineUpSheetEvent =
  /** Adjust: the sheet opens; from Not lined up's note it opens on Match a corner. */
  | { readonly kind: 'open'; readonly match: boolean }
  /** ×, Esc, the edit turn lost, the photo gone: what was moved stays; no question. */
  | { readonly kind: 'close' }
  /** Done: what was moved stays, and the foot asks Back to `before` or Stay. */
  | { readonly kind: 'done'; readonly before: PictureChoice }
  /** Back, Stay, or other work: the question goes. */
  | { readonly kind: 'finish_end' }
  /** Line up, from the Picture menu: open once the photo shows. */
  | { readonly kind: 'line_up' }
  /** The straight-down picture went before it showed: the wish to open goes with it. */
  | { readonly kind: 'line_up_cancel' }
  | { readonly kind: 'compare'; readonly share: number }
  | { readonly kind: 'match' }
  /** The tap on the photo's corner, at its place on the ground as the photo shows now. */
  | { readonly kind: 'match_photo'; readonly at: GroundPoint }
  /** The second tap moved the photo: the sheet comes back for the last 10 cm. */
  | { readonly kind: 'matched' }
  /** × between the two taps: nothing moved, the sheet returns. */
  | { readonly kind: 'match_cancel' }
  /** A drag or an arrow moved the photo. */
  | { readonly kind: 'moved' }
  /** Back to automatic: no hand on it any more. */
  | { readonly kind: 'back' }
  | { readonly kind: 'shut_note' };

/** The sheet put away: what was moved stays, its own parts start over. */
const SHUT = { open: false, match: null, compare: 1, hand: null, finish: null } as const;

type On<K extends LineUpSheetEvent['kind']> = (
  sheet: LineUpSheet,
  event: Extract<LineUpSheetEvent, { kind: K }>,
) => LineUpSheet;

const ON: { readonly [K in LineUpSheetEvent['kind']]: On<K> } = {
  open: (sheet, event) => ({
    ...sheet,
    open: true,
    noteShut: true,
    match: event.match ? { step: 'photo' } : null,
    finish: null,
    opening: false,
  }),
  close: (sheet) => {
    if (sheet.open) return { ...sheet, ...SHUT };
    return sheet.finish === null ? sheet : { ...sheet, finish: null };
  },
  done: (sheet, event) => (sheet.open ? { ...sheet, ...SHUT, finish: event.before } : sheet),
  finish_end: (sheet) => (sheet.finish === null ? sheet : { ...sheet, finish: null }),
  line_up: (sheet) => (sheet.open || sheet.opening ? sheet : { ...sheet, opening: true }),
  line_up_cancel: (sheet) => (sheet.opening ? { ...sheet, opening: false } : sheet),
  compare: (sheet, event) => {
    const share = Math.min(1, Math.max(0, event.share));
    return share === sheet.compare ? sheet : { ...sheet, compare: share };
  },
  match: (sheet) => (sheet.open ? { ...sheet, match: { step: 'photo' } } : sheet),
  match_photo: (sheet, event) =>
    sheet.match?.step === 'photo'
      ? { ...sheet, match: { step: 'lines', onPhoto: event.at } }
      : sheet,
  matched: (sheet) => (sheet.match === null ? sheet : { ...sheet, match: null, hand: 'matched' }),
  match_cancel: (sheet) => (sheet.match === null ? sheet : { ...sheet, match: null }),
  moved: (sheet) => (sheet.hand === 'moved' ? sheet : { ...sheet, hand: 'moved' }),
  back: (sheet) => (sheet.hand === null ? sheet : { ...sheet, hand: null }),
  shut_note: (sheet) => (sheet.noteShut ? sheet : { ...sheet, noteShut: true }),
};

/** The sheet after one event; the same object when the event changes nothing. */
export function lineUpSheetAfter(sheet: LineUpSheet, event: LineUpSheetEvent): LineUpSheet {
  return (ON[event.kind] as On<typeof event.kind>)(sheet, event as never);
}

/** The line-up the studio's own read gives; `null` until it is sure. */
export function automaticOf(automatic: AutomaticLineUp): SiteLineUp | null {
  return automatic.kind === 'found' ? automatic.lineUp : null;
}

/** The chip's word: the person's line-up first, then the studio's, still read, or none. */
export function lineUpStatusOf(document: StudioDocument, automatic: AutomaticLineUp): LineUpStatus {
  if (document.site?.lineUp !== undefined) return 'by_hand';
  if (automatic.kind === 'found') return 'automatic';
  return automatic.kind === 'pending' ? 'pending' : 'not_lined_up';
}

/**
 * The tag beside the picture chip shows only while it needs the person: the line-up still read, or
 * none the studio is sure of. Lined up, by the studio or by hand, it says nothing new.
 */
export function lineUpTagShownOf(status: LineUpStatus): boolean {
  return status === 'pending' || status === 'not_lined_up';
}

/** The note the foot says once on the straight-down picture. */
export type LineUpNote = 'lined_up' | 'not_lined_up' | 'no_roofs' | 'view_only';

/**
 * The foot's note, said once while the straight-down picture shows in the top view: who edits, for
 * a reader; a roof first, with none drawn; else lined up, or not. None while the line-up is still
 * read, while the sheet is open, or once it was put away.
 */
export function lineUpNoteOf(facts: {
  readonly status: LineUpStatus | null;
  readonly sheet: LineUpSheet;
  readonly topView: boolean;
  readonly editor: boolean;
  readonly hasRoof: boolean;
}): LineUpNote | null {
  const { status, sheet } = facts;
  if (status === null || status === 'pending' || sheet.open || sheet.noteShut) return null;
  if (!facts.topView) return null;
  if (!facts.editor) return 'view_only';
  if (!facts.hasRoof) return 'no_roofs';
  return status === 'not_lined_up' ? 'not_lined_up' : 'lined_up';
}

/** What the sheet holds for the studio's focus: the sheet, Match a corner, or nothing open. */
export function lineUpJobOf(sheet: LineUpSheet): 'sheet' | 'match' | null {
  if (!sheet.open) return null;
  return sheet.match === null ? 'sheet' : 'match';
}

/** The line under the sheet's title. */
export type LineUpSheetLine = 'automatic' | 'by_hand' | 'matched' | 'not_lined_up';

export function lineUpSheetLineOf(status: LineUpStatus, hand: LineUpHand | null): LineUpSheetLine {
  if (status === 'by_hand') return hand === 'matched' ? 'matched' : 'by_hand';
  return status === 'automatic' ? 'automatic' : 'not_lined_up';
}

/**
 * Match a corner: the photo moved so the ground point tapped on it, `onPhoto` — where it shows
 * now — lands on `onLines`, the same corner of the drawn lines, however far. Kept to 10 cm.
 */
export function lineUpMatched(
  document: StudioDocument,
  onPhoto: GroundPoint,
  onLines: GroundPoint,
  automatic: SiteLineUp | null = null,
): StudioDocument {
  const now = lineUpOf(document, automatic);
  return lineUpDragged(
    document,
    {
      east: now.east + onLines.east - onPhoto.east,
      north: now.north + onLines.north - onPhoto.north,
    },
    automatic,
  );
}

/**
 * The picture the first roof keeps (M04-10). On the straight-down picture moved by a line-up, the
 * lines are drawn where the sky picture lays the roofs, so they keep the sky picture: the line-up
 * stays on for them. With no line-up in force they keep the straight-down picture, which lies on
 * the map already.
 */
export function stampDrawnOn(
  shown: PictureStamp | null,
  sky: PictureStamp | null,
  linedUp: boolean,
): PictureStamp | null {
  return shown?.source === 'google_solar' && linedUp && sky !== null ? sky : shown;
}
