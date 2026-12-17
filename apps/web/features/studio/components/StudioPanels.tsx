'use client';
import type { PanelRowShown, PanelsDrawn, SteelDrawn, SteelViewDrawn } from '@heliogrid/data/react';
import type { ThemePalette } from '@heliogrid/theme';
import { memo, useMemo } from 'react';
import type { ChromeRoom } from '../hooks/use-chrome-room';
import { usePanelMaterials, usePanelShapes } from './panel-materials';
import type { PanelsInScene } from './panels-in-scene';
import type { RowMarksFacts } from './row-marks-layer';
import { PanelRows } from './StudioPanelRows';
import { StudioPanelSun } from './StudioPanelSun';
import { StudioPanelsFloor } from './StudioPanelsFloor';
import { StudioRowMarks } from './StudioRowMarks';
import { StudioRowsPicked } from './StudioRowsPicked';
import { StudioSafety } from './StudioSafety';
import { StudioSteel } from './StudioSteel';
import { StudioSteelFall } from './StudioSteelFall';
import { StudioSteelPartPull } from './StudioSteelPartPull';
import { StudioSteelPicked } from './StudioSteelPicked';
import { StudioSteelRods } from './StudioSteelRods';
import { StudioSteelTapMarks, StudioSteelThingMark } from './StudioSteelTapMarks';
import { StudioSteelViewMarks } from './StudioSteelViewMarks';
import { StudioSteelWalkways } from './StudioSteelWalkways';
import { StudioSteelByEngineer, StudioSteelZones } from './StudioSteelZones';
import { StudioWeatherPlay } from './StudioWeatherPlay';
import type { SteelInScene } from './steel-in-scene';

/**
 * The design's panels in the scene (`T-M05-004`, plan §10): placed ones with their frames and plain
 * legs, offered ones as clear glass; in the top view each lies flat on the map at its true place. In the
 * Structure step the steel stands under them (`T-M05-005`), and they turn to glass over it.
 * A finger finds a panel by the maths on the ground under it, never by these meshes.
 */

export const StudioPanels = memo(function StudioPanels({
  drawn,
  flat,
  still,
  palette,
  marks,
  free,
  steel,
  views,
  sizes,
  walks,
}: {
  /** The sizes on the steel and the picked part (`T-M05-005`). */
  sizes: PanelsInScene['sizes'];
  /** The walkways' handles over the 3D, which hear where the view stands. */
  walks: PanelsInScene['walks'];
  drawn: PanelsDrawn;
  /**
   * A view of the steel: the panels solid (the walk, the customer) or gone until the build reaches them,
   * and how it is built, the steps done in zinc under the one lit.
   */
  views: SteelInScene;
  /** The Structure step's steel: there the panels are glass, and the plain legs of a row with steel go. */
  steel: SteelDrawn;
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
  const { view } = views;
  const panelsAs = view?.panels ?? 'glass';
  const bare = useSameRows(steel.rows);
  const look = {
    flat,
    materials,
    shapes,
    // Glass only over steel drawn: with none chosen the panels stand solid, as the Panels step left them.
    glass: steel.here && steel.made !== null && panelsAs === 'glass',
    bare,
    legs: !steel.here,
  };
  const { rows, hand } = drawn;
  const inHand = hand?.row ?? null;
  // A row in hand is drawn on its own: the others stay as they are while it moves.
  const held = useMemo(() => (inHand === null ? NO_ROWS : [inHand]), [inHand]);
  return (
    <group name="panels">
      <StudioPanelsFloor {...{ drawn, flat, still, palette }} layer={marks.layer} />
      <StudioSafety drawn={drawn.safety} {...{ flat, palette }} />
      {panelsAs === 'none' ? null : (
        <>
          <PanelRows rows={rows} {...look} />
          <PanelRows rows={held} {...look} />
        </>
      )}
      {flat ? null : <SteelDrawnAs {...{ steel, view, palette, still }} />}
      {flat ? null : <StudioSteelViewMarks steel={views} palette={palette} free={free} />}
      {flat || !steel.here ? null : (
        <>
          <StudioSteelPicked
            {...sizes}
            made={steel.made}
            marked={steel.marked}
            families={steel.families}
            palette={palette}
          />
          <StudioSteelZones zones={steel.zones} rows={rows} palette={palette} />
          <StudioSteelByEngineer ids={steel.byEngineer} rows={rows} palette={palette} />
          <StudioSteelTapMarks
            taps={steel.taps}
            palette={palette}
            words={views.taps}
            units={views.units}
          />
          <StudioSteelThingMark thing={views.thing} layer={marks.layer} />
          <StudioSteelRods
            rods={steel.rods}
            palette={palette}
            words={views.rod}
            layer={marks.layer}
            room={free}
          />
          <StudioSteelFall fall={steel.fall} palette={palette} />
          <StudioSteelPartPull made={steel.made} screen={sizes.screen} palette={palette} />
          <StudioSteelWalkways
            drawn={steel.walks}
            palette={palette}
            handles={walks}
            screen={sizes.screen}
          />
        </>
      )}
      {flat ? null : (
        <StudioWeatherPlay
          drawn={steel.weather}
          rows={rows}
          palette={palette}
          units={marks.units}
          layer={marks.layer}
        />
      )}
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

/**
 * The rows with steel, the same set while the same rows have it: a walkway's handle pulled remakes the
 * step's facts on every move, and the panels' matrices are laid again only when these rows change.
 */
function useSameRows(rows: ReadonlySet<string>): ReadonlySet<string> {
  const key = [...rows].sort().join('\n');
  // biome-ignore lint/correctness/useExhaustiveDependencies: the rows' names are what the set is kept by
  return useMemo(() => rows, [key]);
}
/** Each of two layers of steel drawn at once takes half the steel's cap. */
const HALF = 0.5;

/** The steel as the step draws it; how it is built draws the steps done, and the step shown lit over them. */
function SteelDrawnAs({
  steel,
  view,
  palette,
  still,
}: {
  steel: SteelDrawn;
  view: SteelViewDrawn | null;
  palette: ThemePalette;
  still: boolean;
}) {
  const build = view?.build ?? null;
  const done = useMemo(
    () => (build === null ? null : { ...steel, made: build.done }),
    [steel, build],
  );
  const lit = useMemo(
    () =>
      build === null ? null : { ...steel, made: build.lit, look: 'offer' as const, rise: null },
    [steel, build],
  );
  // The rows *Show* lit after the panels changed while the step was away (`E34`), blue over the zinc.
  const shown = useMemo(
    () =>
      steel.lit === null ? null : { ...steel, made: steel.lit, look: 'offer' as const, rise: null },
    [steel],
  );
  // Two layers drawn at once share the steel's one cap of triangles.
  if (done === null || lit === null) {
    const share = shown === null ? 1 : HALF;
    return (
      <>
        <StudioSteel drawn={steel} palette={palette} still={still} share={share} />
        {shown === null ? null : (
          <StudioSteel drawn={shown} palette={palette} still={still} share={share} />
        )}
      </>
    );
  }
  return (
    <>
      <StudioSteel drawn={done} palette={palette} still={still} share={HALF} />
      <StudioSteel drawn={lit} palette={palette} still={still} share={HALF} />
    </>
  );
}
