import { describe, expect, it } from 'vitest';
import { EMPTY_STUDIO_DOCUMENT, type StudioDocument } from '../../src/studio/document';
import { focusOf } from '../../src/studio/focus';
import { studioJobOf } from '../../src/studio/focus-job';
import {
  type AutomaticLineUp,
  LINE_UP_SHEET_START,
  type LineUpSheet,
  type LineUpSheetEvent,
  lineUpEdgesOf,
  lineUpJobOf,
  lineUpMatched,
  lineUpNoteOf,
  lineUpSheetAfter,
  lineUpSheetLineOf,
  lineUpStatusOf,
  stampDrawnOn,
} from '../../src/studio/line-up-sheet';
import { LINE_UP_SHIFT_MAX_M } from '../../src/studio/site-data';
import { lineUpNudged, lineUpOf } from '../../src/studio/site-view';

/**
 * Line up the picture in 2D (RFC "Line up the true-position picture in 2D", board v7): Match a
 * corner, Shift's 1 m, the limit, the chip's words, the sheet's state, and the first roof's
 * picture while a line-up is on.
 */

const design: StudioDocument = { ...EMPTY_STUDIO_DOCUMENT, roofs: [] };
const found: AutomaticLineUp = { kind: 'found', lineUp: { east: -0.3, north: 2.4, lift: 0 } };

describe('Match a corner', () => {
  it('lands the photo point on the line point, kept to 10 cm', () => {
    // The photo shows its corner 4.92 m north and 1.48 m west of the lines' corner.
    const matched = lineUpMatched(design, { east: 1.48, north: 10 }, { east: 0, north: 5.08 });
    expect(lineUpOf(matched)).toEqual({ east: -1.5, north: -4.9, lift: 0 });
  });

  it('adds to the line-up in force: the photo point is where the photo shows it now', () => {
    const matched = lineUpMatched(
      design,
      { east: 3, north: 3 },
      { east: 4, north: 1 },
      found.lineUp,
    );
    expect(lineUpOf(matched).east).toBeCloseTo(0.7, 9);
    expect(lineUpOf(matched).north).toBeCloseTo(0.4, 9);
  });

  it('stops at the limit', () => {
    const far = lineUpMatched(design, { east: 0, north: 0 }, { east: 0, north: 40 });
    expect(lineUpOf(far).north).toBe(LINE_UP_SHIFT_MAX_M);
  });

  it('two taps on one point move nothing', () => {
    expect(lineUpMatched(design, { east: 2, north: 2 }, { east: 2, north: 2 })).toBe(design);
  });
});

describe('the arrows and their keys', () => {
  it('Shift and an arrow key is ten steps: 1 m, not 10 cm', () => {
    expect(lineUpOf(lineUpNudged(design, { east: 0, north: -1 }, null, 10)).north).toBeCloseTo(
      -1,
      9,
    );
  });

  it('the limit is as far as the photo moves, and that arrow turns off', () => {
    let moved = design;
    for (let i = 0; i < 20; i += 1) moved = lineUpNudged(moved, { east: 0, north: 1 }, null, 10);
    expect(lineUpOf(moved).north).toBeCloseTo(LINE_UP_SHIFT_MAX_M, 9);
    expect(lineUpEdgesOf(lineUpOf(moved))).toEqual({
      east: false,
      west: false,
      north: true,
      south: false,
    });
  });
});

describe('what the chip and the sheet say', () => {
  it.each<[string, StudioDocument, AutomaticLineUp, string]>([
    ['the person’s move first', lineUpNudged(design, { east: 1, north: 0 }), found, 'by_hand'],
    ['then the studio’s own', design, found, 'automatic'],
    ['still being read', design, { kind: 'pending' }, 'pending'],
    ['none it is sure of', design, { kind: 'none' }, 'not_lined_up'],
  ])('%s', (_, document, automatic, status) => {
    expect(lineUpStatusOf(document, automatic)).toBe(status);
  });

  it('the sheet’s line names the last hand, and the limit', () => {
    const at = { east: 0, north: LINE_UP_SHIFT_MAX_M, lift: 0 };
    expect(lineUpSheetLineOf('by_hand', 'matched', { east: 1, north: 0, lift: 0 })).toBe('matched');
    expect(lineUpSheetLineOf('by_hand', 'moved', at)).toBe('at_limit');
    expect(lineUpSheetLineOf('automatic', null, { east: 1, north: 0, lift: 0 })).toBe('automatic');
  });
});

const played = (...events: LineUpSheetEvent[]): LineUpSheet =>
  events.reduce(lineUpSheetAfter, LINE_UP_SHEET_START);

describe('the sheet', () => {
  it('Adjust opens it and puts the note away; Done closes it and the photo shows whole again', () => {
    const open = played({ kind: 'open', match: false }, { kind: 'compare', share: 0.5 });
    expect(open).toMatchObject({ open: true, noteShut: true, compare: 0.5 });
    expect(lineUpSheetAfter(open, { kind: 'close' })).toMatchObject({ open: false, compare: 1 });
  });

  it('Match a corner takes the photo’s tap, then the lines’, then gives the sheet back', () => {
    const photo = played({ kind: 'open', match: false }, { kind: 'match' });
    expect(photo.match).toEqual({ step: 'photo' });
    const lines = lineUpSheetAfter(photo, { kind: 'match_photo', at: { east: 1, north: 2 } });
    expect(lines.match).toEqual({ step: 'lines', onPhoto: { east: 1, north: 2 } });
    expect(lineUpSheetAfter(lines, { kind: 'matched' })).toMatchObject({
      open: true,
      match: null,
      hand: 'matched',
    });
  });

  it('× between the two taps moves nothing: the sheet returns', () => {
    const lines = played(
      { kind: 'open', match: true },
      { kind: 'match_photo', at: { east: 1, north: 2 } },
      { kind: 'match_cancel' },
    );
    expect(lines).toMatchObject({ open: true, match: null, hand: null });
  });

  it('Compare stays between none and all of the photo', () => {
    expect(played({ kind: 'compare', share: 3 }).compare).toBe(1);
    expect(played({ kind: 'compare', share: -1 }).compare).toBe(0);
  });

  it('an event that changes nothing gives the same sheet', () => {
    expect(lineUpSheetAfter(LINE_UP_SHEET_START, { kind: 'close' })).toBe(LINE_UP_SHEET_START);
  });
});

describe('the foot’s one note', () => {
  const at = {
    status: 'automatic',
    sheet: LINE_UP_SHEET_START,
    topView: true,
    editor: true,
    hasRoof: true,
  } as const;

  it.each([
    ['lined up', at, 'lined_up'],
    ['not lined up', { ...at, status: 'not_lined_up' }, 'not_lined_up'],
    ['no roof yet', { ...at, hasRoof: false }, 'no_roofs'],
    ['a reader', { ...at, editor: false }, 'view_only'],
    ['still lining up', { ...at, status: 'pending' }, null],
    ['not on the straight-down picture', { ...at, status: null }, null],
    ['the sheet open', { ...at, sheet: { ...LINE_UP_SHEET_START, open: true } }, null],
    ['put away', { ...at, sheet: { ...LINE_UP_SHEET_START, noteShut: true } }, null],
    ['in 3D', { ...at, topView: false }, null],
  ] as const)('%s', (_, facts, note) => {
    expect(lineUpNoteOf(facts)).toBe(note);
  });

  it('the job: the sheet, Match a corner, or none', () => {
    expect(lineUpJobOf(LINE_UP_SHEET_START)).toBeNull();
    const open = played({ kind: 'open', match: false });
    expect(lineUpJobOf(open)).toBe('sheet');
    expect(lineUpJobOf(lineUpSheetAfter(open, { kind: 'match' }))).toBe('match');
  });
});

describe('what shows while the sheet is open', () => {
  const facts = {
    view: 'top',
    canEdit: true,
    hasRoof: true,
    lidar: false,
    saveAsks: false,
  } as const;
  const slots = { undo: true, redo: true };

  it('no roof mark, so a drag moves the photo and a tap never picks a roof', () => {
    const job = studioJobOf('looking', {
      roofs: false,
      sheet: false,
      picture: false,
      menu: false,
      lineUp: 'sheet',
    });
    const parts = focusOf({ ...facts, job, phone: false, slots });
    expect(job).toBe('lining_up');
    expect(parts).toMatchObject({
      otherHandles: 'hidden',
      lengthLabels: 'hidden',
      pictureChip: 'shown',
      undo: 'shown',
      zoom: 'shown',
      bottomBar: 'hidden',
    });
    // A phone's sheet spans the foot: its tools step aside.
    expect(focusOf({ ...facts, job, phone: true, slots })).toMatchObject({ zoom: 'hidden' });
  });

  it('Match a corner keeps the foot for its two steps; the tools step aside', () => {
    const job = studioJobOf('looking', {
      roofs: false,
      sheet: false,
      picture: false,
      menu: false,
      lineUp: 'match',
    });
    expect(focusOf({ ...facts, job, phone: false, slots })).toMatchObject({
      bottomBar: 'main',
      zoom: 'hidden',
      undo: 'hidden',
      otherHandles: 'hidden',
    });
  });
});

describe('the first roof drawn on the straight-down picture', () => {
  const straight = { source: 'google_solar', takenOn: '2025-10-17' };
  const sky = { source: 'google', takenOn: '2024-03-01' };

  it('keeps the sky picture while a line-up moves the photo, so the line-up stays on', () => {
    expect(stampDrawnOn(straight, sky, true)).toBe(sky);
  });

  it('keeps the straight-down picture with no line-up, as it lies on the map', () => {
    expect(stampDrawnOn(straight, sky, false)).toBe(straight);
    expect(stampDrawnOn(sky, sky, true)).toBe(sky);
  });
});
