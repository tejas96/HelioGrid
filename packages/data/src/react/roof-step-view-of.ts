import {
  cornerNearest,
  draftViewOf,
  dragBeforeOf,
  dragTagAt,
  focusJobOf,
  ghostOf,
  guideSpansOf,
  handlesRoofOf,
  heldCircleOf,
  heldCornerOf,
  kindLineOf,
  labelLayoutOf,
  levelClearOf,
  penCrossSpansOf,
  pickedAngleOf,
  type RoofFacts,
  type RoofStepState,
  roofBarOf,
  roofHandles,
  roofHeightOf,
  roofMarksOf,
  roofStartHeightM,
  type StudioDocument,
  screenProjector,
  snapMarkOf,
  stepRefused,
  tagPlaceOf,
} from '@heliogrid/domain';
import type { RoofStepView } from './roof-step-view';
import { lengthBoxIn, sizeCardIn } from './size-card';

/** What the roof step's view is built from: its state, the design and the reader's choices. */
interface RoofStepViewFacts {
  readonly roofStep: RoofStepState;
  readonly shown: StudioDocument | null;
  readonly document: StudioDocument | null;
  readonly facts: RoofFacts;
  readonly startHeightM: number;
  readonly picked: boolean;
  readonly helpersRefused: boolean;
  readonly noPicture: boolean;
  readonly units: Parameters<typeof lengthBoxIn>[1];
  readonly sizing: Extract<RoofStepState, { kind: 'sizing' }> | null;
  readonly numberEntry: RoofStepView['numberEntry'];
}

/** The roof step's view, built from what it is built from alone: the same facts, the same view. */
export function roofStepViewOf(at: RoofStepViewFacts): RoofStepView {
  const { roofStep, shown, document, facts, startHeightM, picked, helpersRefused } = at;
  const { noPicture, units, sizing, numberEntry } = at;
  return {
    roofStep,
    heights:
      shown?.roofs.map((roof) => roofHeightOf(roof, roofStartHeightM(shown, roof, facts))) ?? [],
    startHeightM,
    job: focusJobOf(roofStep),
    magnet: picked,
    magnetRefused: helpersRefused,
    shown,
    roofMarks: shown === null ? [] : roofMarksOf(shown),
    draft:
      roofStep.kind === 'drawing' && document !== null ? draftViewOf(roofStep, document) : null,
    bar: document === null ? null : roofBarOf(roofStep, document, noPicture, units),
    kindLine: kindLineOf(roofStep, document),
    stepOff: {
      less: sizing === null || stepRefused(sizing, -1, units),
      more: sizing === null || stepRefused(sizing, 1, units),
    },
    sizeCard: sizeCardIn(roofStep, document, units, numberEntry),
    lengthBox: lengthBoxIn(roofStep, units),
    numberEntry,
    layoutLabels: labelLayoutOf,
    placeTag: tagPlaceOf,
    clearLevel: levelClearOf,
    screenProjector,
    pickedAngle: shown === null ? null : pickedAngleOf(roofStep, shown),
    guideSpans: guideSpansOf(roofStep),
    penCross: penCrossSpansOf(roofStep),
    dragTagAt: dragTagAt(roofStep),
    snapMark: snapMarkOf(roofStep),
    ghost: ghostOf(roofStep),
    dragBefore: dragBeforeOf(roofStep),
    heldCircle: heldCircleOf(roofStep),
    heldCorner: heldCornerOf(roofStep),
    handlesRoof: document === null ? null : handlesRoofOf(roofStep, document),
    cornerNearest: (roof, near) => cornerNearest(shown?.roofs[roof]?.corners ?? [], near),
    handlesOf: (roof, gap) => {
      const corners = shown?.roofs[roof]?.corners;
      return corners === undefined ? null : roofHandles(corners, gap);
    },
  };
}
