'use client';
import type { RoofFacts, StudioDocument } from '@heliogrid/domain';
import { rowsKeepWay } from '@heliogrid/domain/studio-kernel';
import { useMemo } from 'react';

/**
 * Whether rows that stand as they were laid keep less than the walkway's width now, read from where they
 * stand, so it is as true after the design is opened again; asked only while something says it.
 */
export function useRowsKeepLess(
  document: StudioDocument | null,
  facts: RoofFacts,
  wayM: number,
  asked: boolean,
): boolean {
  return useMemo(
    () => asked && document !== null && !rowsKeepWay(document, facts, wayM),
    [asked, document, facts, wayM],
  );
}
