'use client';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import { ShellGlyph } from '@heliogrid/ui';
import { useMoving } from './StudioMoving';

/** Where the sun stands, at the top right under the compass: `127° SE · 25° up`. */
export function StudioSunBearing({ words }: { words: StudioCanvasWords }) {
  const { sunBar } = useMoving();
  if (sunBar === null || sunBar.view === null) return null;
  const { view, playing } = sunBar;
  const { stands } = view;
  // Spoken when the sun settles, never on every frame of a play.
  return (
    <span className="hg-sun-bearing" role={playing ? undefined : 'status'}>
      <ShellGlyph name="sun" size="sm" tone="current" />
      {stands === null
        ? words.sunBelow
        : words.sunBearing(stands.azimuthDegrees, stands.point, stands.upDegrees)}
    </span>
  );
}
