'use client';
import type { PanelRowShown, PanelsDrawn } from '@heliogrid/data/react';
import type { ThemePalette } from '@heliogrid/theme';
import { memo, useMemo } from 'react';
import type { ChromeRoom } from '../hooks/use-chrome-room';
import { usePanelMaterials, usePanelShapes } from './panel-materials';
import type { RowMarksFacts } from './row-marks-layer';
import { PanelRows } from './StudioPanelRows';
import { StudioPanelSun } from './StudioPanelSun';
import { StudioPanelsFloor } from './StudioPanelsFloor';
import { StudioRowMarks } from './StudioRowMarks';
import { StudioRowsPicked } from './StudioRowsPicked';
import { StudioSafety } from './StudioSafety';

/**
 * The design's panels in the scene (`T-M05-004`, plan §10): placed ones with their frames and plain
 * legs, offered ones as clear glass; in the top view each lies flat on the map at its true place.
 * A finger finds a panel by the maths on the ground under it, never by these meshes.
 */

export const StudioPanels = memo(function StudioPanels({
  drawn,
  flat,
  still,
  palette,
  marks,
  free,
}: {
  drawn: PanelsDrawn;
  /** The top view: every panel lies on the map. */
  flat: boolean;
  /** The device asks for less motion. */
  still: boolean;
  palette: ThemePalette;
  /** What the marks round the row in hand say and do. */
  marks: Pick<RowMarksFacts, 'units' | 'words' | 'moves' | 'layer' | 'wordsAt'> & {
    readonly saySun: (percent: number) => string;
  };
  /** The room the bars take over the map: a word about a row keeps clear of them. */
  free: ChromeRoom;
}) {
  const materials = usePanelMaterials(palette);
  const shapes = usePanelShapes();
  const look = { flat, materials, shapes };
  const { rows, hand } = drawn;
  const inHand = hand?.row ?? null;
  // A row in hand is drawn on its own: the others stay as they are while it moves.
  const held = useMemo(() => (inHand === null ? NO_ROWS : [inHand]), [inHand]);
  return (
    <group name="panels">
      <StudioPanelsFloor {...{ drawn, flat, still, palette }} layer={marks.layer} />
      <StudioSafety drawn={drawn.safety} {...{ flat, palette }} />
      <PanelRows rows={rows} {...look} />
      <PanelRows rows={held} {...look} />
      {drawn.sun === null ? null : (
        <StudioPanelSun
          {...{ rows, flat, palette }}
          drawn={drawn.sun}
          say={marks.saySun}
          layer={marks.layer}
        />
      )}
      <StudioRowsPicked
        {...{ flat, palette }}
        picked={drawn.picked}
        area={drawn.area}
        stays={drawn.stays}
        free={free}
        wordsAt={marks.wordsAt}
        words={marks.words}
        layer={marks.layer}
      />
      {hand === null ? null : <StudioRowMarks {...{ hand, flat, palette, ...marks }} />}
    </group>
  );
});

const NO_ROWS: readonly PanelRowShown[] = [];
