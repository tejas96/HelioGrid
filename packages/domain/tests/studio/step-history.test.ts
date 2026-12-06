import { describe, expect, it } from 'vitest';
import { EMPTY_STUDIO_DOCUMENT, type Roof, type StudioDocument } from '../../src/studio/document';
import { historyAfter, historyOf, historyUndone } from '../../src/studio/history';
import { objectOfKind } from '../../src/studio/objects-edit';
import { changeStepOf, undoRedoIn } from '../../src/studio/step-history';

/**
 * Which step a change of the design belongs to, and what Undo and Redo may walk in a step: a step
 * never changes what it does not show (`stepShows`), so Undo in the Roof step stops at a change the
 * Objects step made, and walks it again from the Objects step.
 */
const roof: Roof = {
  id: 'r1',
  corners: [
    { east: 0, north: 0 },
    { east: 8, north: 0 },
    { east: 8, north: 6 },
  ],
  edges: ['traced', 'traced', 'traced'],
  tracedOn: 'sky',
  height: null,
};
const tank = objectOfKind('t1', 'water_tank', { at: { east: 2, north: 2 }, on: 'r1' });
const withRoof: StudioDocument = { ...EMPTY_STUDIO_DOCUMENT, roofs: [roof] };
const withTank: StudioDocument = { ...withRoof, objects: [tank] };
const moved: Roof = { ...roof, corners: [...roof.corners.slice(0, 2), { east: 8, north: 7 }] };

describe('changeStepOf', () => {
  it.each([
    ['nothing changed', withRoof, withRoof, null],
    ['a roof drawn is the Roof step’s', EMPTY_STUDIO_DOCUMENT, withRoof, 'roof'],
    ['a thing added is the Objects step’s', withRoof, withTank, 'objects'],
    // A roof moved carries its things with it: the change is still the roof's.
    [
      'a roof change that moves its things is the Roof step’s',
      withTank,
      { ...withTank, roofs: [moved], objects: [{ ...tank, at: { east: 2, north: 3 } }] },
      'roof',
    ],
    // A part rebuilt with the same content is no change of it.
    [
      'a thing added beside roofs rebuilt as they were is the Objects step’s',
      withRoof,
      { ...withTank, roofs: [{ ...roof }] },
      'objects',
    ],
  ] as const)('%s', (_name, before, after, step) => {
    expect(changeStepOf(before, after)).toBe(step);
  });
});

describe('undoRedoIn', () => {
  // A roof drawn (Roof step), then a tank added (Objects step).
  const history = historyAfter(historyAfter(historyOf(EMPTY_STUDIO_DOCUMENT), withRoof), withTank);

  it.each([
    ['the Roof step does not undo the Objects step’s tank', 'roof', history, false, false],
    ['the Objects step undoes it', 'objects', history, true, false],
    // Undone from the Objects step: the Roof step may not redo it, the Objects step may.
    ['the Roof step does not redo it', 'roof', historyUndone(history), true, false],
    ['the Objects step redoes it', 'objects', historyUndone(history), true, true],
  ] as const)('%s', (_name, here, walked, undo, redo) => {
    expect(undoRedoIn(here, walked)).toMatchObject({ undo, redo });
  });

  it('says which step holds a change the step in hand may not walk', () => {
    expect(undoRedoIn('roof', history)).toMatchObject({
      undoWaitsIn: 'objects',
      redoWaitsIn: null,
    });
    expect(undoRedoIn('objects', history)).toMatchObject({ undoWaitsIn: null, redoWaitsIn: null });
    expect(undoRedoIn('roof', historyUndone(history))).toMatchObject({
      undoWaitsIn: null,
      redoWaitsIn: 'objects',
    });
  });

  it('a later Roof step change on top is the Roof step’s to undo again', () => {
    const later = historyAfter(history, { ...withTank, roofs: [moved] });
    expect(undoRedoIn('roof', later)).toMatchObject({ undo: true, redo: false });
    expect(undoRedoIn('roof', historyOf(withTank))).toEqual({
      undo: false,
      redo: false,
      undoWaitsIn: null,
      redoWaitsIn: null,
    });
  });
});
