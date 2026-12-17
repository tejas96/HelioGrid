'use client';
import type { EngineerFault, EngineerScreen } from '@heliogrid/data/react';
import type { MeasurementSystem } from '@heliogrid/domain';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import { type MarketFormat, useFormat } from '@heliogrid/ui';
import { EngineerGroup, EngineerLine, lookOf } from './StudioSteelEngineerLines';

/**
 * The checker's marks at the head of the engineer's list (`T-M05-005`, `E25`, plan §7.5): each place by
 * its row (and leg), what is there and what the rule asks; the same places stand orange on the steel
 * while the list is open, and a tap flies to the row.
 */

/** A mark's figures in the reader's units: its length, the most it may be, and the sag rod's rule. */
function figuresOf(
  { fault }: EngineerFault,
  sagRodM: number,
  format: MarketFormat,
  units: MeasurementSystem,
) {
  const length = (metres: number) => format.steelLength(metres, units);
  // An anchor's depth and its distance from the slab's edge are steel's own sizes: mm.
  if (fault.kind === 'anchor_deep' || fault.kind === 'anchor_edge') {
    const most = fault.kind === 'anchor_deep' ? fault.mostMm : fault.leastMm;
    const mm = (value: number) => format.withUnit(value, 'mm');
    return { m: mm(fault.mm), most: mm(most), sag: length(sagRodM) };
  }
  const m =
    fault.kind === 'no_line'
      ? length(fault.x1 - fault.x0)
      : 'm' in fault && fault.m !== undefined
        ? length(fault.m)
        : '';
  const most = 'most' in fault ? length(fault.most) : '';
  return { m, most, sag: length(sagRodM) };
}

export function StudioSteelEngineerFaults({
  engineer,
  words,
  units,
}: {
  engineer: EngineerScreen;
  words: StudioCanvasWords;
  units: MeasurementSystem;
}) {
  const format = useFormat();
  const said = words.steel.follow.engineer.checked;
  const { faults, sagRodM } = engineer;
  if (faults.length === 0) return null;
  return (
    <EngineerGroup head={said.group}>
      {faults.map((one, i) => {
        const { fault } = one;
        if ('walk' in fault) return null;
        const past = fault.kind === 'span' && fault.m > sagRodM;
        const [fact, from] = said.fault(fault, one, figuresOf(one, sagRodM, format, units), past);
        return (
          <EngineerLine
            // A row may hold two marks of a kind: the place in the list keeps each its own.
            // biome-ignore lint/suspicious/noArrayIndexKey: the checker's marks have no id of their own
            key={i}
            glyph="alert-triangle"
            fact={fact}
            from={from}
            onLook={lookOf(engineer, { kind: 'rows', rows: one.rows })}
          />
        );
      })}
    </EngineerGroup>
  );
}
