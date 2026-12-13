'use client';
import type { PanelKind, PanelRow, RoofWay } from '@heliogrid/domain';
import { useContext, useEffect, useState } from 'react';
import { SiteReaderContext } from './site-readers';
import type { PanelGround } from './use-panel-design';

/**
 * The way a person walks on each flat roof with these rows on it (`T-M05-004`), worked out only while
 * something shows it; `null` until then, and while it is worked out again.
 */
let wish = 0;

export function usePanelWays(
  ground: PanelGround | null,
  rows: readonly PanelRow[],
  kinds: readonly PanelKind[],
  shown: boolean,
): readonly RoofWay[] | null {
  const { panels: reader } = useContext(SiteReaderContext);
  const [ways, setWays] = useState<{
    readonly of: object;
    readonly ways: readonly RoofWay[];
  } | null>(null);
  useEffect(() => {
    if (ground === null || !shown) return;
    let wanted = true;
    wish += 1;
    void reader.ways({ ...ground, wish, rows, kinds }).then((found) => {
      if (wanted && found !== null) setWays({ of: rows, ways: found });
    });
    return () => {
      wanted = false;
    };
  }, [reader, ground, rows, kinds, shown]);
  return shown && ways !== null && ways.of === rows ? ways.ways : null;
}
