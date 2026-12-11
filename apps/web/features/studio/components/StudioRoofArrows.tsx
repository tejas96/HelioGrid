'use client';
import type { SunlessStudio } from '@heliogrid/data/react';
import type { RoofMarksView } from '@heliogrid/domain';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import { pointText } from './roof-marks-place';

/**
 * The side lit on the model (board 6.3): where it has a wall, the wall's face; along its edge, the
 * side itself. Its parapet height is set in the side's sheet.
 */
export function LitSide({ studio, marks }: { studio: SunlessStudio; marks: RoofMarksView }) {
  const side = studio.sideRows;
  if (side === null) return null;
  const top = studio.scene.levels[side.roof]?.topM ?? 0;
  const from = marks.corners[side.side];
  const to = marks.corners[(side.side + 1) % marks.corners.length];
  if (from === undefined || to === undefined) return null;
  const wall = side.parapetHeight;
  return (
    <svg className="hg-roof-lines" aria-hidden="true">
      {wall === null ? null : (
        <path
          className="hg-roof-side-face"
          data-pts={[
            `${pointText(from)} ${top}`,
            `${pointText(to)} ${top}`,
            `${pointText(to)} ${top + wall.value}`,
            `${pointText(from)} ${top + wall.value}`,
          ].join(';')}
          data-closed="true"
          data-top={top}
        />
      )}
      <path
        className="hg-roof-side-lit"
        data-pts={[from, to].map(pointText).join(';')}
        data-top={top + (wall?.value ?? 0)}
      />
    </svg>
  );
}

/**
 * What the open roof crosses as it changes (board 10.3): the roof crossed is ringed in the check
 * colour, with a tag that names it. Allowed, and marked to check.
 */
export function Crossings({ studio, words }: { studio: SunlessStudio; words: StudioCanvasWords }) {
  const crossings = studio.sheetRows?.crossings ?? [];
  if (crossings.length === 0) return null;
  return (
    <>
      <svg className="hg-roof-lines" aria-hidden="true">
        {crossings.map((crossing) => {
          const marks = studio.roofMarks[crossing.roof];
          if (marks === undefined) return null;
          return (
            <path
              key={`${crossing.kind}-${crossing.roof}`}
              className="hg-roof-crossed"
              data-pts={marks.corners.map(pointText).join(';')}
              data-closed="true"
              data-top={studio.scene.levels[crossing.roof]?.topM ?? 0}
            />
          );
        })}
      </svg>
      {crossings.map((crossing) => {
        const marks = studio.roofMarks[crossing.roof];
        if (marks === undefined) return null;
        return (
          <span
            key={`${crossing.kind}-${crossing.roof}`}
            className="hg-roof-at"
            data-at={pointText(marks.middle)}
            data-top={studio.scene.levels[crossing.roof]?.topM ?? 0}
            data-tag="true"
          >
            <span className="hg-roof-tag" data-tone="check" role="status">
              {words.crossing(crossing)}
            </span>
          </span>
        );
      })}
    </>
  );
}
