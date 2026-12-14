'use client';
import type { GroundUnderRow, RoofScene, StudioDocument } from '@heliogrid/domain';
import { rowSurfaceOf } from '@heliogrid/domain/studio-kernel';
import { useMemo } from 'react';

/** The ground each row of the design stands on, as the model has it: what a cut of its panels reads. */
export function useGroundUnder(document: StudioDocument | null, scene: RoofScene): GroundUnderRow {
  return useMemo(
    () => (row) => {
      const roof = document?.roofs.findIndex(({ id }) => id === row.on) ?? -1;
      return rowSurfaceOf(scene, roof, row.at).ground;
    },
    [document, scene],
  );
}
