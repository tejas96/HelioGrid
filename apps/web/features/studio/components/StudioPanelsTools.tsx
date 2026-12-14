'use client';
import type { PanelsScreen } from '@heliogrid/data/react';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import { IconButton, ShellGlyph, useFormat } from '@heliogrid/ui';
import { StudioPanelsAdd } from './StudioPanelsAdd';
import { StudioPanelsRows } from './StudioPanelsRows';

/**
 * The Panels step's own tools, first in the row at the foot (`T-M05-004`, S31, S36): several rows picked
 * with a box, and Safety and free space. A reader has none of them.
 */
export function StudioPanelsTools({
  panels,
  editable,
  rests,
  words,
}: {
  panels: Pick<PanelsScreen, 'here' | 'picking' | 'moves' | 'rowCount' | 'safety' | 'safetyMoves'>;
  editable: boolean;
  /** Measure runs: the step's own tools wait, as the things' do. */
  rests: boolean;
  words: StudioCanvasWords;
}) {
  if (!panels.here || !editable || rests) return null;
  const { picking, moves, rowCount, safety, safetyMoves } = panels;
  return (
    <>
      {rowCount > 1 ? (
        <IconButton
          label={words.panel.pickMany}
          pressed={picking}
          onClick={picking ? moves.close : moves.openMany}
        >
          <ShellGlyph name="box-select" size="md" />
        </IconButton>
      ) : null}
      <IconButton
        label={words.panel.safety}
        pressed={safety !== null}
        onClick={safetyMoves.openSafety}
      >
        <ShellGlyph name="shield" size="md" />
      </IconButton>
    </>
  );
}

/**
 * The step's left column (S30, S32): every row in one list, with how many there are, over + that adds
 * panels by hand. On a phone each opens at
 * the foot. A reader sees the list, never +.
 */
export function StudioPanelsColumn({
  panels,
  rests,
  editable,
  words,
  beside,
}: {
  panels: PanelsScreen;
  /** Measure runs: the step's own tools wait. */
  rests: boolean;
  editable: boolean;
  words: StudioCanvasWords;
  /** Each opens beside its tool; on an upright phone it opens at the foot, in the tools' place. */
  beside: boolean;
}) {
  const format = useFormat();
  const { here, list, add, rowCount, moves, addMoves } = panels;
  if (!here || rests) return null;
  return (
    <>
      {rowCount === 0 ? null : (
        <span className="hg-studio-view-opener hg-studio-roofs-button hg-panels-rows-tool">
          <IconButton
            label={words.panel.allRowsCount(rowCount)}
            pressed={list !== null}
            onClick={list === null ? moves.openRows : moves.close}
          >
            <ShellGlyph name="layers" size="md" />
          </IconButton>
          <span className="hg-studio-roofs-count" aria-hidden>
            {format.number(rowCount)}
          </span>
          {beside ? <StudioPanelsRows {...{ panels, words }} at="beside" footRef={null} /> : null}
        </span>
      )}
      {editable ? (
        <span className="hg-studio-view-opener hg-studio-objects-add">
          <IconButton
            label={words.panel.addPanels}
            pressed={add !== null}
            onClick={add === null ? addMoves.openAdd : moves.close}
          >
            <ShellGlyph name="plus" size="md" />
          </IconButton>
          {beside ? <StudioPanelsAdd {...{ panels, words }} at="beside" footRef={null} /> : null}
        </span>
      ) : null}
    </>
  );
}
