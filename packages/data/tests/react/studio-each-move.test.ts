// @vitest-environment happy-dom

import type { StudioDocumentWire } from '@heliogrid/contracts';
import { IN_FORMATS } from '@heliogrid/domain';
import { act, waitFor } from '@testing-library/react';
import { createElement, type ReactNode, StrictMode } from 'react';
import { describe, expect, it } from 'vitest';
import { STUDIO_MOVE_FIELDS } from '../../src/react/steady-studio';
import { useStudioScreen } from '../../src/react/use-studio-screen';
import { stored } from './studio-document-origin';
import {
  aDesign,
  DESIGNS_ROLE,
  designId,
  mountedOver,
  origin,
  SANGLI,
  settle,
} from './studio-origin';
import { aPhoto, aPlan } from './studio-picture-origin';

/**
 * Each move a hand makes in the studio — the pencil over the map, a corner dragged, the sun's time
 * slid, the roof's edge dragged on the street photo — changes only the fields that show it, named once beside the model (`STUDIO_MOVE_FIELDS`):
 * every other field keeps its very object, so a part kept from rendering by its props is not drawn
 * again. A slider that turns a picture or a plan holds its value and is one change on release.
 */
const RECTANGLE: StudioDocumentWire['roofs'][number] = {
  id: '01a50000-0000-7000-8000-000000000911',
  corners: [
    { east: 0, north: 0 },
    { east: 8, north: 0 },
    { east: 8, north: 6 },
    { east: 0, north: 6 },
  ],
  edges: ['traced', 'traced', 'traced', 'traced'],
  tracedOn: 'sky',
  height: { metres: 4, setBy: 'person' },
};

const strict = (children: ReactNode): ReactNode => createElement(StrictMode, null, children);

const PLAN_ID = '01a50000-0000-7000-8000-0000000000c1';
const PHOTO_ID = '01a50000-0000-7000-8000-0000000000c2';
const LAID = { at: { east: -6, north: -4 }, turnDeg: 0, metresPerUnit: 0.02 } as const;
const PLAN: NonNullable<StudioDocumentWire['plan']> = {
  pictureId: PLAN_ID,
  ...LAID,
  // Its lines are in millimetres: the house is 12 × 8 m.
  metresPerUnit: 0.001,
  scaleFrom: 'file',
  seeThrough: 80,
  locked: false,
  hidden: false,
  page: 1,
};

async function opened(document: Partial<StudioDocumentWire> = {}) {
  origin.designs = [aDesign(1)];
  origin.roles = [DESIGNS_ROLE];
  origin.site = { ...origin.site, pin: SANGLI.pin };
  stored.document = { ...stored.document, roofs: [RECTANGLE], ...document };
  const view = mountedOver(() => useStudioScreen(designId(1), IN_FORMATS), undefined, strict);
  await waitFor(() => expect(view.result.current.document?.roofs).toHaveLength(1));
  await waitFor(() => expect(view.result.current.editing.kind).toBe('editor'));
  return view;
}

type Opened = Awaited<ReturnType<typeof opened>>;

/** The fields the moves changed, past the ones their kind may change. */
function movedPast(view: Opened, kind: keyof typeof STUDIO_MOVE_FIELDS, moves: (() => void)[]) {
  const before = view.result.current as unknown as Record<string, unknown>;
  for (const move of moves) act(move);
  const after = view.result.current as unknown as Record<string, unknown>;
  const may: readonly string[] = STUDIO_MOVE_FIELDS[kind];
  return Object.keys(after).filter((name) => after[name] !== before[name] && !may.includes(name));
}

describe('a move changes only what shows it', () => {
  it('the pencil over the map', async () => {
    const view = await opened();
    const { moves } = view.result.current;
    act(() => moves.draw());
    act(() => moves.tap({ east: 20, north: 0 }));
    act(() => moves.hover({ east: 21, north: 1 }));
    const hovers = [22, 23, 24].map((east) => () => moves.hover({ east, north: 2 }));
    expect(movedPast(view, 'hover', hovers)).toEqual([]);
    expect(view.result.current.roofStep.kind).toBe('drawing');
  });

  it('the pencil over the map, with a plan laid under it', async () => {
    aPlan(PLAN_ID);
    const view = await opened({ plan: PLAN });
    await waitFor(() => expect(view.result.current.own.plan).not.toBeNull());
    const { moves } = view.result.current;
    act(() => moves.draw());
    act(() => moves.tap({ east: 20, north: 0 }));
    act(() => moves.hover({ east: 21, north: 1 }));
    const hovers = [22, 23, 24].map((east) => () => moves.hover({ east, north: 2 }));
    expect(movedPast(view, 'hover', hovers)).toEqual([]);
  });

  it('a corner dragged', async () => {
    const view = await opened();
    const { moves } = view.result.current;
    act(() => moves.grab({ kind: 'corner', roof: 0, corner: 2 }, { east: 8, north: 6 }));
    act(() => moves.drag({ east: 8.5, north: 6.5 }));
    const drags = [9, 9.5, 10].map((east) => () => moves.drag({ east, north: 7 }));
    expect(movedPast(view, 'drag', drags)).toEqual([]);
    expect(view.result.current.shown?.roofs[0]?.corners[2]).toEqual({ east: 10, north: 7 });
  });

  it('the roof’s edge dragged on the street photo', async () => {
    const view = await opened();
    const road = () => view.result.current.road;
    act(() => road().moves.toggle());
    // A photo on the street north of the roof (0–8 m east, 0–6 m north).
    act(() =>
      road().moves.found([{ id: 'north', ...road().toCoordinate({ east: 4, north: 30 }) }]),
    );
    act(() => road().moves.big());
    act(() => road().moves.lineUp());
    expect(road().view.lining).toBe(true);
    act(() => road().moves.drag({ east: 0.2, north: 0, lift: 0 }, false));
    const drags = [0.4, 0.6, 0.8].map(
      (east) => () => road().moves.drag({ east, north: 0.1, lift: 0 }, false),
    );
    expect(movedPast(view, 'roadLine', drags)).toEqual([]);
    expect(road().lineUp).toEqual({ east: 0.8, north: 0.1, lift: 0 });
  });

  it("the sun's time slid", async () => {
    const view = await opened();
    const { moves } = view.result.current;
    act(() => moves.see('3d'));
    act(() => moves.openSun());
    act(() => moves.slideSun(200));
    const slides = [240, 280, 320].map((minutes) => () => moves.slideSun(minutes));
    expect(movedPast(view, 'sun', slides)).toEqual([]);
    expect(view.result.current.sunBar.view?.line?.minutes).toBe(320);
  });
});

const lastSave = () => stored.saves.at(-1);

describe('a Turn slider is one change, on release', () => {
  it("the plan's turn: held while it slides, one save and one Undo step when let go", async () => {
    aPlan(PLAN_ID);
    const view = await opened({ plan: PLAN });
    await waitFor(() => expect(view.result.current.own.plan).not.toBeNull());
    const { ownMoves } = view.result.current;
    for (const deg of [5, 10, 15]) act(() => ownMoves.turnPlan(deg, false));
    expect(view.result.current.own.plan?.laid.turnDeg).toBe(15);
    expect(view.result.current.document?.plan?.turnDeg).toBe(0);
    expect(stored.saves).toHaveLength(0);
    act(() => ownMoves.turnPlan(20, true));
    await waitFor(() => expect(lastSave()?.plan?.turnDeg).toBe(20));
    act(() => view.result.current.moves.undo());
    await waitFor(() => expect(lastSave()?.plan?.turnDeg).toBe(0));
    expect(stored.saves).toHaveLength(2);
  });

  it("the plan's see-through: held while it slides, one save when let go", async () => {
    aPlan(PLAN_ID);
    const view = await opened({ plan: PLAN });
    await waitFor(() => expect(view.result.current.own.plan).not.toBeNull());
    const { ownMoves } = view.result.current;
    for (const percent of [70, 60]) act(() => ownMoves.seePlanThrough(percent, false));
    expect(view.result.current.own.plan?.laid.seeThrough).toBe(60);
    expect(stored.saves).toHaveLength(0);
    act(() => ownMoves.seePlanThrough(50, true));
    await waitFor(() => expect(lastSave()?.plan?.seeThrough).toBe(50));
    expect(stored.saves).toHaveLength(1);
  });

  it("your picture's turn: held while it slides, one save and one Undo step when let go", async () => {
    aPhoto(PHOTO_ID);
    const view = await opened({
      picture: 'own',
      ownPicture: { pictureId: PHOTO_ID, ...LAID, scaleFrom: 'person' },
    });
    await waitFor(() => expect(view.result.current.picture.kind).toBe('own'));
    const { ownMoves } = view.result.current;
    for (const deg of [5, 10]) act(() => ownMoves.turnPicture(deg, false));
    const shown = view.result.current.picture;
    expect(shown.kind === 'own' && shown.laid.turnDeg).toBe(10);
    expect(stored.saves).toHaveLength(0);
    act(() => ownMoves.turnPicture(15, true));
    await waitFor(() => expect(lastSave()?.ownPicture?.turnDeg).toBe(15));
    act(() => view.result.current.moves.undo());
    await waitFor(() => expect(lastSave()?.ownPicture?.turnDeg).toBe(0));
    expect(stored.saves).toHaveLength(2);
  });

  it('a turn held when the card closes is dropped: nothing saved, the picture as it was', async () => {
    aPhoto(PHOTO_ID);
    const view = await opened({
      picture: 'own',
      ownPicture: { pictureId: PHOTO_ID, ...LAID, scaleFrom: 'person' },
    });
    await waitFor(() => expect(view.result.current.picture.kind).toBe('own'));
    act(() => view.result.current.ownMoves.turnPicture(30, false));
    act(() => view.result.current.ownMoves.closeNorth());
    const shown = view.result.current.picture;
    expect(shown.kind === 'own' && shown.laid.turnDeg).toBe(0);
    expect(stored.saves).toHaveLength(0);
  });
});

describe('a held Turn is dropped by every way out, and its release then keeps nothing', () => {
  async function planHeldAt(deg: number) {
    aPlan(PLAN_ID);
    const view = await opened({ plan: PLAN });
    await waitFor(() => expect(view.result.current.own.plan).not.toBeNull());
    act(() => view.result.current.ownMoves.pickPlan(true));
    act(() => view.result.current.ownMoves.turnPlan(deg, false));
    expect(view.result.current.own.plan?.laid.turnDeg).toBe(deg);
    return view;
  }

  const WAYS: [string, (view: Opened) => void][] = [
    ['Undo', (view) => view.result.current.moves.undo()],
    ['the plan put down', (view) => view.result.current.ownMoves.pickPlan(false)],
    ['a tap off the plan', (view) => view.result.current.ownMoves.tapPlan({ east: 80, north: 80 })],
    ['the plan locked', (view) => view.result.current.ownMoves.lockPlan(true)],
    ['the plan hidden', (view) => view.result.current.ownMoves.hidePlan(true)],
    ['the plan removed', (view) => view.result.current.ownMoves.removePlan()],
  ];

  it.each(WAYS)('%s', async (_, way) => {
    const view = await planHeldAt(25);
    act(() => way(view));
    act(() => view.result.current.ownMoves.turnPlan(25, true));
    await settle();
    expect(stored.saves.some((save) => save.plan?.turnDeg === 25)).toBe(false);
    expect(view.result.current.own.plan?.laid.turnDeg ?? 0).toBe(0);
  });

  it('a release, then the slider let go again on its blur: one save', async () => {
    const view = await planHeldAt(25);
    act(() => view.result.current.ownMoves.turnPlan(25, true));
    act(() => view.result.current.ownMoves.turnPlan(25, true));
    await waitFor(() => expect(lastSave()?.plan?.turnDeg).toBe(25));
    await settle();
    expect(stored.saves).toHaveLength(1);
  });

  it('let go at the stored value, as a tab past the slider does: nothing kept', async () => {
    aPlan(PLAN_ID);
    const view = await opened({ plan: PLAN });
    await waitFor(() => expect(view.result.current.own.plan).not.toBeNull());
    act(() => view.result.current.ownMoves.turnPlan(0, true));
    await settle();
    expect(stored.saves).toHaveLength(0);
    expect(view.result.current.canUndo).toBe(false);
  });

  it('a step of − or + with nothing held: one change', async () => {
    aPlan(PLAN_ID);
    const view = await opened({ plan: PLAN });
    await waitFor(() => expect(view.result.current.own.plan).not.toBeNull());
    act(() => view.result.current.ownMoves.turnPlan(5, true));
    await waitFor(() => expect(lastSave()?.plan?.turnDeg).toBe(5));
    expect(stored.saves).toHaveLength(1);
  });
});
