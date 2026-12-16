'use client';
import type { SteelFrameRow } from '@heliogrid/contracts';
import {
  roofFrameOf,
  type SteelCable,
  type SteelInRoof,
  type SteelMarketFacts,
  steelFrameIdOf,
} from '@heliogrid/domain';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';
import { queryKeys } from '../cache/keys';
import { useAction } from './action';
import { useRepositories } from './context';
import { useTenantId } from './use-tenant-id';

/**
 * The makers a company typed from their sheets (`T-M05-005`, §7.7, `R20`): the cable frames and in-roof
 * kits among its own frames, which the Structure step alone offers; the app never sizes one itself.
 * *Add a maker* keeps a new table as the company's frame, for every design to take.
 */

/** A maker's table, as *Add a maker* sends it. */
export type MakerTyped =
  | { readonly ready: 'cable'; readonly cable: SteelCable }
  | { readonly ready: 'in_roof'; readonly inRoof: SteelInRoof };

export interface SteelMakers {
  readonly cable: SteelCable | null;
  readonly inRoof: SteelInRoof | null;
  /** Keeps a maker's table; `true` once the company keeps it. */
  readonly add: (typed: MakerTyped) => Promise<boolean>;
  /** A table is being sent: its button waits. */
  readonly adding: boolean;
  /** The last send failed: the sheet says so and keeps what was typed. */
  readonly failed: boolean;
}

/** The first maker of a kind among the company's frames; `null` with none typed. */
function makerOf<Block>(
  rows: readonly SteelFrameRow[],
  pick: (row: SteelFrameRow) => Block | undefined,
) {
  for (const row of rows) {
    const block = pick(row);
    if (block !== undefined) return block;
  }
  return null;
}

export function useSteelMakers(wanted: boolean, facts: SteelMarketFacts): SteelMakers {
  const repositories = useRepositories();
  const tenantId = useTenantId();
  const queryClient = useQueryClient();
  const queryKey = [...queryKeys.studio.all(tenantId), 'steel-frames'] as const;
  const query = useQuery({
    queryKey,
    queryFn: ({ signal }) => repositories.studio.steelFrames(signal),
    enabled: tenantId !== '' && wanted,
  });
  const action = useAction(
    async (typed: MakerTyped) => {
      // The company keeps the frame without an id: a design gives its own copy one of its own.
      const id = steelFrameIdOf(1);
      const made = id === null ? null : roofFrameOf(typed.ready, facts, id, typed);
      if (made === null) throw new Error('The market pack has no rail section for this frame.');
      const { id: _id, ...frame } = made;
      const name = typed.ready === 'cable' ? typed.cable.maker : typed.inRoof.maker;
      return repositories.studio.addSteelFrame({ name, frame });
    },
    { onDone: () => queryClient.invalidateQueries({ queryKey }) },
  );
  const rows = query.data;
  const makers = useMemo(
    () => ({
      cable: rows === undefined ? null : makerOf(rows, (row) => row.frame.cable),
      inRoof: rows === undefined ? null : makerOf(rows, (row) => row.frame.inRoof),
    }),
    [rows],
  );
  const { run } = action;
  return useMemo(
    () => ({
      ...makers,
      add: async (typed: MakerTyped) => (await run(typed)).kind === 'done',
      adding: action.pending,
      failed: action.failure !== null,
    }),
    [makers, run, action.pending, action.failure],
  );
}
