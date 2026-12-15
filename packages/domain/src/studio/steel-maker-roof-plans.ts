import { type CableRow, cableRowsOf } from './steel-maker-cable';
import type { SteelRowAsk, SteelSite } from './steel-maker-input';
import { openBlocksOf } from './steel-maker-inroof';
import { type PergolaPlan, pergolasOf } from './steel-maker-pergola';

/**
 * What spans rows, planned once before each table is made (`T-M05-005`): the pergolas the rows of
 * pergola frames make together, each roof's cable frame — its lines spread apart and its anchors
 * shared out — and the in-roof tables that do not close one block on their side. Planned on the
 * tables asked: rows in sight alone plan among themselves, and every row plans the whole roof.
 */
export interface RoofPlans {
  readonly pergolas: ReadonlyMap<number, PergolaPlan>;
  readonly cables: ReadonlyMap<number, CableRow>;
  readonly openBlocks: ReadonlySet<number>;
}

/** The plans of the tables asked. */
export function roofPlansOf(site: SteelSite, asks: readonly SteelRowAsk[]): RoofPlans {
  const cables = new Map<number, CableRow>();
  const byRoof = new Map<number, SteelRowAsk[]>();
  for (const ask of asks) {
    if (ask.frame.ready !== 'cable') continue;
    byRoof.set(ask.roof, [...(byRoof.get(ask.roof) ?? []), ask]);
  }
  for (const group of byRoof.values())
    for (const [index, row] of cableRowsOf(site, group)) cables.set(index, row);
  return {
    pergolas: pergolasOf(asks),
    cables,
    openBlocks: openBlocksOf(asks.filter((ask) => ask.frame.ready === 'in_roof')),
  };
}
