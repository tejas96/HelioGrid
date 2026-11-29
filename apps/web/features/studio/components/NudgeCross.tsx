'use client';
import type { TranslatedText } from '@heliogrid/contracts';
import type { GroundPoint } from '@heliogrid/domain';
import { IconButton, ShellGlyph } from '@heliogrid/ui';

/** Each arrow's way on the screen, east and north before the view's turn. */
const ARROWS = [
  { key: 'up', screen: [0, 1], glyph: 'chevron-up' },
  { key: 'left', screen: [-1, 0], glyph: 'chevron-left' },
  { key: 'right', screen: [1, 0], glyph: 'chevron-right' },
  { key: 'down', screen: [0, -1], glyph: 'chevron' },
] as const;

/** An arrow's way on the ground, turned by the view: `turn` radians from north up. */
export function groundWayOf(screenEast: number, screenNorth: number, turn: number): GroundPoint {
  return {
    east: screenEast * Math.cos(turn) - screenNorth * Math.sin(turn),
    north: screenEast * Math.sin(turn) + screenNorth * Math.cos(turn),
  };
}

/**
 * Four 10 cm arrows as one small cross — up over left, down, right — turned by the view, so each
 * moves the way it points on the screen (LiDAR's Move, the line-up sheet). An arrow whose way
 * stands at its limit is off.
 */
export function NudgeCross({
  name,
  labels,
  turnOf,
  onNudge,
  offWay = null,
  showName = true,
}: {
  name: TranslatedText;
  labels: {
    readonly up: TranslatedText;
    readonly down: TranslatedText;
    readonly left: TranslatedText;
    readonly right: TranslatedText;
  };
  turnOf: () => number;
  onNudge: (way: GroundPoint) => void;
  /** An arrow that way can move no further; `null`: every arrow works. */
  offWay?: ((way: GroundPoint) => boolean) | null;
  /** The cross's name beside it; spoken alone where its row names it already. */
  showName?: boolean;
}) {
  const turn = turnOf();
  return (
    <div className="hg-lidar-nudge">
      {showName ? <span>{name}</span> : null}
      <fieldset className="hg-lidar-cross" aria-label={name}>
        {ARROWS.map((arrow) => {
          const way = () => groundWayOf(arrow.screen[0], arrow.screen[1], turnOf());
          return (
            <IconButton
              key={arrow.key}
              label={labels[arrow.key]}
              variant="ghost"
              disabled={offWay?.(groundWayOf(arrow.screen[0], arrow.screen[1], turn)) === true}
              onClick={() => onNudge(way())}
            >
              <ShellGlyph name={arrow.glyph} size="sm" />
            </IconButton>
          );
        })}
      </fieldset>
    </div>
  );
}
