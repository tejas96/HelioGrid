'use client';
import type { PanelsScreen } from '@heliogrid/data/react';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import { IconButton, ShellGlyph } from '@heliogrid/ui';

/**
 * The Panels step's own tools, first in the row at the foot (`T-M05-004`, S36): Safety and free space.
 * A reader has none of them.
 */
export function StudioPanelsTools({
  panels,
  editable,
  rests,
  words,
}: {
  panels: Pick<PanelsScreen, 'here' | 'safety' | 'safetyMoves'>;
  editable: boolean;
  /** Measure runs: the step's own tools wait, as the things' do. */
  rests: boolean;
  words: StudioCanvasWords;
}) {
  if (!panels.here || !editable || rests) return null;
  return (
    <IconButton
      label={words.panel.safety}
      pressed={panels.safety !== null}
      onClick={panels.safetyMoves.openSafety}
    >
      <ShellGlyph name="shield" size="md" />
    </IconButton>
  );
}
