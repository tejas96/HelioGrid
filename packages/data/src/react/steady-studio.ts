'use client';
import type { RoofName } from '@heliogrid/domain';
import { useState } from 'react';
import type { StudioScreen } from './studio-screen-view';

/**
 * What a value held in the hand moves — a height on its slider, a number on its row: the roof it
 * belongs to, the marks and the rows that show it, and the camera that frames its top. Every other
 * field of the studio keeps its very object while the value slides (`tests/react/studio-held-values`).
 */
export const STUDIO_HELD_FIELDS = [
  'heights',
  'roofSheet',
  'heightEntry',
  'heightHeld',
  'numberTyped',
  'scene',
  'topMarks',
  'roofList',
  'sheetRows',
  'fit',
  'fitUpM',
] as const satisfies readonly (keyof StudioScreen)[];

type HeldField = (typeof STUDIO_HELD_FIELDS)[number];

/** The studio without what a held value moves: a part that takes only this cannot show it. */
export type SteadyStudio = Omit<StudioScreen, HeldField>;

const HELD: ReadonlySet<string> = new Set(STUDIO_HELD_FIELDS);

/**
 * The steady studio: the same object while every field in it stays, a new one the render any of
 * them changes — so a part given it and kept from rendering by its props renders only when what it
 * can read moved, and never shows an old value. Kept as derived state: a changed field sets it
 * while rendering, and React renders again at once with it, before any child.
 */
export function useSteadyStudio(studio: StudioScreen): SteadyStudio {
  const [kept, setKept] = useState(() => steadyOf(studio));
  if (!movedFrom(kept, studio)) return kept;
  const next = steadyOf(studio);
  setKept(next);
  return next;
}

function steadyOf(studio: StudioScreen): SteadyStudio {
  const steady: Record<string, unknown> = {};
  for (const [name, value] of Object.entries(studio)) if (!HELD.has(name)) steady[name] = value;
  return steady as SteadyStudio;
}

function movedFrom(kept: SteadyStudio, studio: StudioScreen): boolean {
  const now = studio as unknown as Record<string, unknown>;
  const was = kept as unknown as Record<string, unknown>;
  for (const name of Object.keys(now)) if (!HELD.has(name) && was[name] !== now[name]) return true;
  return false;
}

/**
 * Each roof's name as the Roofs list gives it, by the roof's place in the design: the same list
 * while every name stays, so a part that names roofs is not moved by a height that slides.
 */
export function useRoofNames(marks: readonly { readonly name: RoofName }[]): readonly RoofName[] {
  const [kept, setKept] = useState<readonly RoofName[]>(() => marks.map((mark) => mark.name));
  const same =
    kept.length === marks.length && kept.every((name, i) => sameName(name, marks[i]?.name));
  if (same) return kept;
  const next = marks.map((mark) => mark.name);
  setKept(next);
  return next;
}

function sameName(a: RoofName, b: RoofName | undefined): boolean {
  if (b === undefined || a.kind !== b.kind) return false;
  return a.kind === 'roof'
    ? b.kind === 'roof' && a.number === b.number
    : b.kind !== 'roof' && a.with === b.with;
}
