'use client';
import type { SunlessStudio } from '@heliogrid/data/react';
import type { MeasurementSystem } from '@heliogrid/domain';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import { useFormat } from '@heliogrid/ui';
import { pointText } from './roof-marks-place';
import { lidarShown } from './StudioLidar';
import { Crossings, LitSide } from './StudioRoofArrows';

/** On a side's sheet, the open roof's side lit, its wall's face shown. */
function OpenSideMarks({ studio, index }: { studio: SunlessStudio; index: number }) {
  const roof = studio.roofMarks[index];
  if (roof === undefined || studio.sheetPart.kind !== 'side') return null;
  return <LitSide studio={studio} marks={roof} />;
}

/**
 * The marks on the roofs in 3D (`T-M05-002`, part b): none on a roof at rest — a tap on the roof
 * itself opens its sheet, and the Roofs list opens it from the keyboard; the open roof wears a
 * blue ring and a soft fill. No arrow (the owner's word): its height, slope and walls are set in
 * its sheet. No outline, no length, no corner, no handle.
 */
export function StudioRoofTops({
  studio,
  words,
  units,
}: {
  studio: SunlessStudio;
  words: StudioCanvasWords;
  units: MeasurementSystem;
}) {
  const format = useFormat();
  const open = studio.roofSheet?.roof ?? null;
  const editable = studio.editing.kind === 'editor';
  // The height in hand pulled level with something: a line across the model there, and its name.
  const pull = studio.heightPull;
  const level =
    pull === null ? null : words.heightLevel(pull.to, format.roofHeight(pull.levelM, units));
  return (
    <>
      <svg className="hg-roof-lines" aria-hidden="true">
        {pull === null ? null : (
          <path
            className="hg-roof-level"
            data-pts={pull.line.map(pointText).join(';')}
            data-top={pull.levelM}
          />
        )}
        {studio.roofMarks.map((roof, index) =>
          index === open ? (
            <g key={roof.id}>
              <path
                className="hg-roof-picked-fill"
                data-pts={roof.corners.map(pointText).join(';')}
                data-closed="true"
                data-top={studio.scene.levels[index]?.topM ?? 0}
              />
              <path
                className="hg-roof-picked-ring"
                data-pts={roof.corners.map(pointText).join(';')}
                data-closed="true"
                data-top={studio.scene.levels[index]?.topM ?? 0}
              />
            </g>
          ) : null,
        )}
      </svg>
      {pull === null || level === null || pull.line[0] === undefined ? null : (
        <span
          className="hg-roof-at"
          data-at={pointText(pull.line[0])}
          data-top={pull.levelM}
          data-tag="true"
        >
          <span className="hg-roof-tag" data-tone="level" role="status">
            {level}
          </span>
        </span>
      )}
      {/* In LiDAR the roof's pin says its height: no second label on it. */}
      {open === null || !editable || lidarShown(studio) ? null : (
        <OpenSideMarks studio={studio} index={open} />
      )}
      <Crossings studio={studio} words={words} />
    </>
  );
}
