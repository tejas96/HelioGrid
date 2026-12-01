'use client';
import type { SteadyStudio } from '@heliogrid/data/react';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import { useFormat } from '@heliogrid/ui';
import { StudioFootNote } from './StudioFootNote';

/** LiDAR's one note with one action: Moved · Undo after a move, above the roof's sheet. */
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
  const distance = format.roofHeight(foot.metres, studio.units);
  return (
    <StudioFootNote
      className="hg-lidar-bar"
      tone="info"
      line={words.lidarFoot(foot, distance)}
      act={{ label: words.undo, onPress: moves.undoMove }}
      close={null}
    />
  );
}
