'use client';
import type { SteadyStudio } from '@heliogrid/data/react';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import { useFormat } from '@heliogrid/ui';
import { StudioFootNote } from './StudioFootNote';

/**
 * LiDAR's one message with one action (board frames 5, 12, 20): Moved · Undo after a move, over
 * Move's sheet; Some roofs are out of place · Fix, at the foot, until its ×.
 */
export function LidarFootMessage({
  studio,
  words,
}: {
  studio: SteadyStudio;
  words: StudioCanvasWords;
}) {
  const format = useFormat();
  const { foot, moves } = studio.lidar;
  if (foot === null) return null;
  const distance = foot.kind === 'moved' ? format.roofHeight(foot.metres, studio.units) : '';
  return (
    <StudioFootNote
      className="hg-lidar-bar"
      tone="info"
      line={words.lidarFoot(foot, distance)}
      act={
        foot.kind === 'moved'
          ? { label: words.undo, onPress: moves.undoMove }
          : { label: words.lidarFix, onPress: moves.fix }
      }
      close={foot.kind === 'off_spot' ? { label: words.lidarHide, onPress: moves.shutFoot } : null}
    />
  );
}
