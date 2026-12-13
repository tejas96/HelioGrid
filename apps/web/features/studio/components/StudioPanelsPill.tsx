'use client';
import type { SteadyStudio } from '@heliogrid/data/react';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import { Pressable, ShellGlyph, useFormat } from '@heliogrid/ui';
import { useCallback, useRef } from 'react';
import { useFocusBack } from '../hooks/use-focus-back';
import { StudioPanelArt } from './StudioPanelArt';

/** The panel's height in the pill, in CSS pixels. */
const ART_PX = 28;

/**
 * The design's panels in one line (`T-M05-004`, S36), at rest at the foot: which panel, how many and
 * what size. Each part opens what changes it.
 */
export function StudioPanelsPill({
  studio,
  words,
  phone,
}: {
  studio: Pick<SteadyStudio, 'panels' | 'editing'>;
  words: StudioCanvasWords;
  phone: boolean;
}) {
  const format = useFormat();
  const { total, moves, footOpen } = studio.panels;
  const { panel, count, kwp } = total;
  const editable = studio.editing.kind === 'editor';
  const opener = useRef<HTMLSpanElement>(null);
  useFocusBack(
    footOpen,
    useCallback(() => opener.current?.querySelector('button') ?? null, []),
  );
  if (count === 0) return <span className="hg-panels-pill hg-panels-none">{words.panel.none}</span>;
  const named = panel === null ? '' : `${panel.brand} ${panel.spec.watt ?? ''} W`;
  const model =
    panel === null ? null : (
      <>
        <StudioPanelArt spec={panel.spec} tall={ART_PX} longestMm={panel.spec.lengthMm ?? 0} />
        <span>{phone ? `${panel.spec.watt ?? ''} W` : named}</span>
      </>
    );
  return (
    <span className="hg-panels-pill">
      <span ref={opener}>
        {editable ? (
          <Pressable
            className="hg-panels-pill-part"
            accessibilityLabel={words.panel.changePanel(named)}
            onPress={moves.openPicker}
          >
            {model}
            <ShellGlyph name="chevron" size="sm" tone="current" />
          </Pressable>
        ) : (
          <span className="hg-panels-pill-part">{model}</span>
        )}
      </span>
      <span className="hg-panels-pill-rule" />
      <span className="hg-panels-pill-part" data-total="true">
        <b>{words.panel.panels(count)}</b>
        <span>{format.number(kwp)} kWp</span>
      </span>
    </span>
  );
}
