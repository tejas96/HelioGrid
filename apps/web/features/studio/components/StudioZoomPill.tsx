'use client';
import type { ZoomEnds } from '@heliogrid/domain';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import { IconButton, ShellGlyph } from '@heliogrid/ui';
import { type Ref, useImperativeHandle, useState } from 'react';

/** What the camera hands the zoom pill when it reaches or leaves a limit. */
export interface StudioZoomPillHandle {
  ends(next: ZoomEnds): void;
}

const NO_END: ZoomEnds = { nearest: false, farthest: false };

/**
 * Zoom in over Zoom out, one pill at the right column's foot (A8): at the camera's nearest, Zoom in
 * goes grey and says why; at its farthest, Zoom out does — never a dead button. The camera tells
 * it only when a limit is reached or left, so it draws again only then.
 */
export function StudioZoomPill({
  handle,
  words,
  onZoomIn,
  onZoomOut,
}: {
  handle: Ref<StudioZoomPillHandle>;
  words: StudioCanvasWords;
  onZoomIn: () => void;
  onZoomOut: () => void;
}) {
  const [ends, setEnds] = useState(NO_END);
  useImperativeHandle(handle, () => ({ ends: setEnds }), []);
  return (
    <span className="hg-studio-glass hg-studio-zoom-pill">
      <IconButton
        label={words.zoomIn}
        variant="ghost"
        disabled={ends.nearest}
        disabledReason={ends.nearest ? words.zoomInEnd : undefined}
        onClick={onZoomIn}
      >
        <ShellGlyph name="plus" size="md" />
      </IconButton>
      <IconButton
        label={words.zoomOut}
        variant="ghost"
        disabled={ends.farthest}
        disabledReason={ends.farthest ? words.zoomOutEnd : undefined}
        onClick={onZoomOut}
      >
        <ShellGlyph name="minus" size="md" />
      </IconButton>
    </span>
  );
}
