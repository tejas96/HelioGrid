import {
  panelSizeOf,
  rowLayOf,
  type SteelStepState,
  type StudioDocument,
  steelBraceSet,
  steelSplitAtJoint,
} from '@heliogrid/domain';
import { aKey } from '../client/creation-key';
import type { PanelsCommit } from './panels-commit';
import { partTargetOf } from './steel-acts-of';
import type { SteelRowsMoves } from './steel-rows-moves-view';
import type { RowsSource } from './steel-rows-of';

/**
 * Two acts on the steel a tap or a picked join makes (`T-M05-005`, §13, `M15`): a brace put in an empty
 * bay, and a heat gap at a long bar's join — the row as two at the panel gap nearest the join, the
 * market's heat gap between them, each half with its own steel. Each is one Undo step.
 */
export function steelPartExtraMoves(context: {
  readonly state: SteelStepState;
  readonly commit: PanelsCommit;
  readonly editable: boolean;
  readonly source: () => RowsSource;
}): Pick<SteelRowsMoves, 'braceAt' | 'heatGap'> {
  const change = (make: (now: StudioDocument, source: RowsSource) => StudioDocument | null) => {
    if (!context.editable) return;
    const source = context.source();
    context.commit((now) => make(now, source));
  };
  return {
    braceAt: (table, line) =>
      change((now, { made }) => {
        const row = made?.rows[table];
        const lead = row?.rows[0];
        if (row === undefined || lead === undefined || line + 1 >= row.lines.length) return null;
        return steelBraceSet(
          now,
          { row: lead, lines: row.lines, line, end: null, mid: 0 },
          'along',
          true,
        );
      }),
    heatGap: () =>
      change((now, source) => {
        const foot = context.state.foot;
        const target = foot?.kind === 'part' ? partTargetOf(source, foot.pick) : null;
        if (target?.kind !== 'join') return null;
        const row = now.panels?.rows.find((one) => one.id === target.at.row);
        const spec = now.panels?.kinds.find((kind) => kind.id === row?.kind)?.spec;
        const size = spec === undefined || row === undefined ? null : panelSizeOf(spec, row.way);
        if (row === undefined || size === null || row.across < 2) return null;
        const lay = rowLayOf(row, size);
        const x = target.joins[target.index] ?? 0;
        // The cut falls in the gap between two panels nearest the join, never at the row's end.
        const pitch = lay.size.alongM + lay.gapM;
        const first = Math.min(row.across - 1, Math.max(1, Math.round((x + lay.gapM / 2) / pitch)));
        const gapM = source.facts.heatGap.gapMm / 1_000;
        return steelSplitAtJoint(now, row, lay, aKey(), first, gapM);
      }),
  };
}
