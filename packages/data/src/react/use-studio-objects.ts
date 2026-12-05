'use client';
import type { SiteDataWire } from '@heliogrid/contracts';
import type {
  Coordinate,
  GroundPoint,
  History,
  Read,
  Roof,
  RoofScene,
  SiteLineUp,
  StepInHand,
  StepPlace,
  StudioDocument,
} from '@heliogrid/domain';
import { roofsOn, stepRail } from '@heliogrid/domain';
import type { SiteGrids } from '@heliogrid/domain/studio-kernel';
import { useMemo, useState } from 'react';
import type { ObjectsDrawn, ObjectsScreen } from './objects-screen-view';
import { useFoundObjects } from './use-found-objects';
import { useObjectsStep } from './use-objects-step';

/** No roofs on screen, one list for every render. */
const NO_ROOFS: readonly Roof[] = [];

/**
 * The Objects step as the studio holds it (`T-M05-003`): the finder over the site data the design
 * already has, and the step's view and acts. It is in hand only once a roof is closed.
 */
export function useStudioObjects(input: {
  readonly roofClosed: boolean;
  readonly document: StudioDocument | null;
  readonly latest: { readonly current: History<StudioDocument> | null };
  readonly change: (next: History<StudioDocument>) => boolean;
  /** A change was refused for the save's size: the design is full; and that note put away. */
  readonly designFull: boolean;
  readonly closeFull: () => void;
  readonly editable: boolean;
  readonly scene: RoofScene;
  /** The design as the screen shows it: its roofs at the places on screen. */
  readonly shown: StudioDocument | null;
  readonly site: {
    readonly read: Read<SiteDataWire>;
    readonly grids: SiteGrids | null;
    readonly lineUp: SiteLineUp;
  };
  readonly pin: Coordinate | null;
  readonly toThreeD: () => void;
  readonly sunOpen: boolean;
  readonly closeOthers: () => void;
  /** Into the Roof step, drawing a roof — from these corners, ready for Close shape, if any. */
  readonly toRoof: (corners: readonly GroundPoint[] | null) => void;
}): {
  readonly screen: ObjectsScreen;
  readonly drawn: ObjectsDrawn;
  readonly rail: readonly StepPlace[];
  readonly step: StepInHand;
} {
  const [inHand, setInHand] = useState<StepInHand>('roof');
  // With every roof gone the Objects step has nothing to stand on: the Roof step is in hand.
  const step: StepInHand = input.roofClosed ? inHand : 'roof';
  const here = step === 'objects';
  const rail = useMemo(() => stepRail(input.roofClosed, step), [input.roofClosed, step]);
  const shownRoofs = input.shown?.roofs ?? NO_ROOFS;
  const { document } = input;
  const straight = useMemo(
    () => (document === null ? NO_ROOFS : roofsOn(document, 'straight_down')),
    [document],
  );
  const { found, bumpAt, buildingAt, groundAt } = useFoundObjects({
    here,
    read: input.site.read,
    grids: input.site.grids,
    lineUp: input.site.lineUp,
    roofs: shownRoofs,
    straight,
    scene: input.scene,
    pin: input.pin,
  });
  const { screen, drawn } = useObjectsStep({
    document: input.document,
    latest: input.latest,
    change: input.change,
    editable: input.editable,
    here,
    setHere: (on) => setInHand(on ? 'objects' : 'roof'),
    scene: input.scene,
    shownRoofs,
    found,
    bumpAt,
    buildingAt,
    groundAt,
    toThreeD: input.toThreeD,
    closeOthers: input.closeOthers,
    toRoof: (corners) => {
      setInHand('roof');
      input.toRoof(corners);
    },
    designFull: input.designFull,
    closeFull: input.closeFull,
    place: input.pin,
    sunOpen: input.sunOpen,
  });
  return { screen, drawn, rail, step };
}
