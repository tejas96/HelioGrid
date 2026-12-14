'use client';
import { type PanelRow, rowIsOwn, type StudioDocument } from '@heliogrid/domain';
import { useEffect, useMemo, useState } from 'react';

const NO_ROWS: readonly PanelRow[] = [];

/**
 * Whether rows of the design were laid with another width of the walkway than it has now, as far as they
 * came into it while it is open here: the design itself keeps no width for a row. A row a person changed
 * stands where they put it.
 */
export function useLaidWithAnother(document: StudioDocument | null, wayM: number): boolean {
  const rows = document?.panels?.rows ?? NO_ROWS;
  const [laid] = useState(() => new Map<string, number>());
  useEffect(() => {
    for (const { id } of rows) if (!laid.has(id)) laid.set(id, wayM);
  }, [rows, laid, wayM]);
  return useMemo(
    () => rows.some((row) => !rowIsOwn(row) && (laid.get(row.id) ?? wayM) !== wayM),
    [rows, laid, wayM],
  );
}
