'use client';
import type { StudioScreen } from '@heliogrid/data/react';
import type { SunShadeFar } from '@heliogrid/domain';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import { Button, type FocusAfter, landFocusOn, ShellGlyph, useFormat } from '@heliogrid/ui';

/**
 * The one line that says the height map stands far above or below a roof (D3): the map's height
 * there and how far off it is, with the way to take it. Its shade, its sun chart and its Sunlight
 * are worked at the height it stands, so each says this wherever it is read. A reader sees the
 * line alone. "Use" takes the line away with its own button: focus then lands on `after`, the
 * heading of the part that held it.
 */
export function StudioMapHeightFar({
  studio,
  far,
  words,
  after,
}: {
  studio: StudioScreen;
  far: SunShadeFar;
  words: StudioCanvasWords;
  after: FocusAfter;
}) {
  const format = useFormat();
  const height = (metres: number) => format.roofHeight(metres, studio.units);
  return (
    <p className="hg-sheet-check hg-map-far" role="status">
      <ShellGlyph name="alert-triangle" size="sm" tone="current" />
      <span className="hg-map-far-words">
        {words.siteFit(far.line, height(far.mapM), height(Math.abs(far.byM)))}
      </span>
      {studio.editing.kind === 'editor' ? (
        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            // The line and this button go with the doubt: focus is put on the heading first, so
            // it is never lost, and stays in the part the person is in.
            after.current?.focus();
            studio.moves.takeMapHeight(far.roof);
            landFocusOn(after);
          }}
        >
          {words.siteUseMapHeight(height(far.mapM))}
        </Button>
      ) : null}
    </p>
  );
}
