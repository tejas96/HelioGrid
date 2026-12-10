'use client';
import type { MeasurementSystem, RoofDataRead, RoofFacts, StudioDocument } from '@heliogrid/domain';
import { type RefObject, useInsertionEffect, useMemo } from 'react';
import { type RoofModelSeen, roofListIn, useRoofModel } from './roof-scene-view';
import { useRoofNames } from './steady-studio';
import type { useStudioSheet } from './use-studio-sheet';
import { useStairsDrawn, type useStudioStairs } from './use-studio-stairs';

/**
 * The roof model drawn from what is shown, with the sheet and the stairs in hand: the model a tap
 * reads is the one shown, kept in `seen` once its render is committed; the stairs keep it the same
 * way, and say what the bar says of them while `unchanged` (no change yet this opening). The
 * Roofs list is in the reader's `units`.
 */
export function useModelDrawn(args: {
  shown: StudioDocument | null;
  facts: RoofFacts;
  pin: { readonly latitude: number } | null;
  sheet: ReturnType<typeof useStudioSheet>;
  stairs: ReturnType<typeof useStudioStairs>;
  seen: RefObject<RoofModelSeen['hitAt']>;
  unchanged: boolean;
  units: MeasurementSystem;
  /** The roofs the height map reads unclearly, by id: the list and the sheet mark them to check. */
  unclear: ReadonlySet<string>;
  /** The ground each roof stands on in LiDAR (G1); `undefined` on the flat picture. */
  grounds?: readonly number[];
}) {
  const { sheet, stairs, seen } = args;
  const { roofSheet, numberInHand, heightHeld } = sheet.state;
  const { hitAt, stairsDropAt, ...model } = useRoofModel(
    args.shown,
    args.facts,
    roofSheet,
    args.pin,
    sheet.side,
    numberInHand,
    stairs.inHand,
    heightHeld,
    sheet.face,
    args.unclear,
    args.grounds,
  );
  useInsertionEffect(() => {
    seen.current = hitAt;
  });
  const drawn = { stairs: model.stairs, stairsAsk: model.stairsAsk, stairsDropAt };
  const stairsMoment = useStairsDrawn(stairs, drawn, args.unchanged);
  const roofNames = useRoofNames(model.topMarks);
  // The Roofs list in the reader's units: the same object while the model's list and the units stay.
  const { roofList: list } = model;
  const roofList = useMemo(() => roofListIn(list, args.units), [list, args.units]);
  return { model: { ...model, roofList }, stairsMoment, roofNames };
}

/**
 * The roofs the height map reads unclearly, by id, with those it reads off their buildings
 * (`roofsOffBuildingOf`, the sheet's own rule); none until it reads.
 */
export function unclearReadsOf(
  reads: { readonly roofs: Readonly<Record<string, RoofDataRead>> } | null,
  off: readonly string[] | null,
): ReadonlySet<string> {
  const unclear = Object.entries(reads?.roofs ?? {}).flatMap(([id, read]) =>
    read.kind === 'roof' && !read.clear ? [id] : [],
  );
  const ids = [...unclear, ...(off ?? [])];
  return new Set(ids);
}
