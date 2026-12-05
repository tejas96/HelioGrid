'use client';
import type { StudioScreen } from '@heliogrid/data/react';
import type {
  FocusParts,
  MeasurementSystem,
  StudioView,
  ViewPlace,
  ZoomEnds,
} from '@heliogrid/domain';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import { IconButton, ShellGlyph } from '@heliogrid/ui';
import { memo, type ReactNode, useCallback, useEffect, useRef } from 'react';
import { useFocusBack } from '../hooks/use-focus-back';
import { MagnetSwitch } from './StudioBarPills';
import { LidarButton } from './StudioLidar';
import { StudioObjectsTools } from './StudioObjectsTools';
import { StudioPencil } from './StudioPencil';
import { StudioRoofsButton } from './StudioRoofsButton';
import { Shown } from './StudioShown';
import { StudioViewPanel } from './StudioViewPanel';
import { StudioZoomPill } from './StudioZoomPill';

/** What the tools read of the studio: none of it moves while a height or a number slides. */
export type ToolsStudio = Pick<
  StudioScreen,
  'moves' | 'lidar' | 'magnet' | 'pencil' | 'panel' | 'viewOpen' | 'objects'
> & {
  /** A roof is picked in Roofs' bar: the magnet stands for the drags to come. */
  readonly roofPicked: boolean;
  /** The time strip is open. */
  readonly sunOpen: boolean;
};

/** The magnet stands while a corner is drawn, and while a roof is picked for the drags to come. */
function magnetShown(part: FocusParts['magnet'], studio: ToolsStudio): boolean {
  if (part === 'shown') return true;
  return part === 'picked' && studio.roofPicked;
}

/**
 * The round tools at the foot (the owner's layout, after the studio tools board, round 4). The left
 * column holds Roofs with their count once a roof stands (`StudioRoofsButton`) over the pencil (×,
 * while drawing), which keeps the bottom place. The right column holds Zoom in over Zoom out in one
 * pill. Every other tool stands in one row along the foot from the pencil's side: Undo, Redo, the
 * trash that clears every corner of the drawing, the magnet while a corner is drawn or a roof is
 * picked — what changes the model — then the sun (3D only; in LiDAR's column on a phone), View (`StudioViewPanel`), LiDAR
 * (`T-M05-002g`), the 2D and 3D switch once a roof stands and Road view (part i) — how it is seen. A tool comes only once
 * it can act and takes no place before; a tool coming moves only the ones after it. Undo and Redo
 * keep the place they took (`undoSlotsOf`), dim while they cannot act.
 */
export const StudioToolRail = memo(function StudioToolRail({
  studio,
  roofCount,
  roofsWaiting,
  view,
  views,
  units,
  editable,
  canUndo,
  canRedo,
  newView,
  parts,
  canWipe,
  foot,
  phone,
  lidarRows,
  roadOpen,
  onRoad,
  words,
  onView,
  onUnits,
  onUndo,
  onRedo,
  onWipe,
  onZoomIn,
  onZoomOut,
  zoomEnds,
}: {
  /** The studio, for the pencil and what it opens. */
  studio: ToolsStudio;
  /** The roofs standing and those waiting to be checked, for the Roofs button and the sun. */
  roofCount: number;
  roofsWaiting: number;
  view: StudioView;
  views: readonly ViewPlace[];
  units: MeasurementSystem;
  editable: boolean;
  canUndo: boolean;
  canRedo: boolean;
  /** The 3D view just opened for the first roof: its circle carries a small dot until seen. */
  newView: boolean;
  /** Which parts show for the job in hand (focus mode). */
  parts: FocusParts;
  /** Two corners or more are drawn: the trash can clear them, which one Undo would not. */
  canWipe: boolean;
  /** On a phone, the canvas's foot, where the View panel opens; `null` on a wide screen. */
  foot: HTMLElement | null;
  /** A phone-width screen: LiDAR opens with its card folded. */
  phone: boolean;
  /** LiDAR's folded card: its button, first in LiDAR's column under ×. */
  lidarRows: ReactNode;
  /** The road view is open: its tool is on. */
  roadOpen: boolean;
  /** The Road view tool opens and closes the street photo; `null` with no key for the map provider's viewer. */
  onRoad: (() => void) | null;
  /** The trash while drawing: every corner goes, and drawing goes on. */
  onWipe: () => void;
  words: StudioCanvasWords;
  onView: (view: StudioView) => void;
  onUnits: (units: MeasurementSystem) => void;
  onUndo: () => void;
  onRedo: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  /** Which end of its zoom the camera stands at: that way's button goes grey. */
  zoomEnds: ZoomEnds;
}) {
  const pencil = useRef<HTMLSpanElement>(null);
  const opener = useRef<HTMLSpanElement>(null);
  const { viewOpen, moves } = studio;
  // LiDAR has its own column under its × (the head's start): the folded card's button, the Sun
  // tool where LiDAR does not hold the time strip open (a phone), then Undo and Redo.
  const lidarOn = studio.lidar.view.on && view !== 'top';
  // A tool that goes there hands the keyboard focus to LiDAR's first tool, as the pencil takes it
  // elsewhere; and LiDAR turned on from its own button, which then goes, lands the focus there too.
  const lidarTools = useRef<HTMLDivElement>(null);
  const focusTo = lidarOn ? lidarTools : pencil;
  useEffect(() => {
    if (!lidarOn) return;
    const lost = document.activeElement === null || document.activeElement === document.body;
    if (!lost) return;
    const frame = requestAnimationFrame(() =>
      lidarTools.current?.querySelector<HTMLElement>('button')?.focus(),
    );
    return () => cancelAnimationFrame(frame);
  }, [lidarOn]);
  const redoTool = (
    <Shown when={editable && parts.redo === 'shown'} off={!canRedo} focusTo={focusTo}>
      <IconButton label={words.redo} disabled={!canRedo} onClick={onRedo}>
        <ShellGlyph name="redo" size="md" />
      </IconButton>
    </Shown>
  );
  const undoTool = (
    <Shown when={editable && parts.undo === 'shown'} off={!canUndo} focusTo={focusTo}>
      <IconButton label={words.undo} disabled={!canUndo} onClick={onUndo}>
        <ShellGlyph name="undo" size="md" />
      </IconButton>
    </Shown>
  );
  // The time strip closed while it held the focus — its ×, Esc, the phone's back: the focus comes
  // back to the Sun tool, which opened it (P14).
  const sunAt = useRef<HTMLSpanElement>(null);
  const toSunTool = useCallback(() => sunAt.current?.querySelector('button') ?? null, []);
  useFocusBack(studio.sunOpen, toSunTool);
  // The road view closed while it held the focus: the focus comes back to its tool.
  const roadAt = useRef<HTMLSpanElement>(null);
  const toRoadTool = useCallback(() => roadAt.current?.querySelector('button') ?? null, []);
  useFocusBack(roadOpen, toRoadTool);
  // The sun and its shade live in 3D only (`FocusParts.sun`): the top view never shows them. The
  // tool opens and closes the time strip.
  const sunTool = (
    <Shown when={view !== 'top' && roofCount > 0 && parts.sun === 'shown'} focusTo={focusTo}>
      <span ref={sunAt} className="hg-studio-tool-sun">
        <IconButton
          label={words.sun}
          pressed={studio.sunOpen}
          onClick={() => (studio.sunOpen ? moves.closeSun() : moves.openSun())}
        >
          <ShellGlyph name="sun" size="md" />
        </IconButton>
      </span>
    </Shown>
  );
  // Zoom in over Zoom out, one pill at the right column's foot: in LiDAR too; grey at a limit.
  const zoomTools = (
    <div className="hg-studio-tools" data-side="right">
      <Shown when={parts.zoom === 'shown'}>
        <StudioZoomPill ends={zoomEnds} words={words} onZoomIn={onZoomIn} onZoomOut={onZoomOut} />
      </Shown>
    </div>
  );
  if (lidarOn) {
    return (
      <>
        <div ref={lidarTools} className="hg-studio-tools" data-side="left" data-lidar="true">
          {lidarRows}
          {sunTool}
          {undoTool}
          {redoTool}
        </div>
        {zoomTools}
      </>
    );
  }
  return (
    <>
      <div className="hg-studio-tools" data-side="left">
        <StudioObjectsTools
          objects={studio.objects}
          editable={editable}
          words={words}
          foot={foot}
        />
        <Shown when={roofCount > 0 && parts.roofs === 'shown'} focusTo={pencil}>
          <StudioRoofsButton
            studio={studio}
            count={roofCount}
            waiting={roofsWaiting}
            words={words}
          />
        </Shown>
        <Shown when={parts.pencil !== 'hidden'}>
          <span ref={pencil} className="hg-studio-pencil">
            <StudioPencil studio={studio} words={words} />
          </span>
        </Shown>
      </div>
      <div className="hg-studio-tools" data-side="row">
        {undoTool}
        {redoTool}
        <Shown when={editable && parts.wipe === 'shown' && canWipe} focusTo={pencil}>
          <IconButton label={words.wipeCorners} onClick={onWipe}>
            <ShellGlyph name="trash" size="md" />
          </IconButton>
        </Shown>
        <Shown when={editable && magnetShown(parts.magnet, studio)} focusTo={pencil}>
          <MagnetSwitch studio={studio} words={words} />
        </Shown>
        {sunTool}
        <Shown when={parts.layers === 'shown' || parts.layers === 'menu'}>
          <span ref={opener} className="hg-studio-view-opener">
            <IconButton
              label={words.view}
              pressed={viewOpen}
              onClick={() => moves.showView(!viewOpen)}
            >
              <ShellGlyph name="sliders" size="md" />
            </IconButton>
            <StudioViewPanel
              open={viewOpen}
              view={view}
              views={views}
              units={units}
              words={words}
              opener={opener}
              foot={foot}
              onView={onView}
              onUnits={onUnits}
              onClose={() => moves.showView(false)}
            />
          </span>
        </Shown>
        <Shown when={parts.lidar === 'shown'}>
          <LidarButton studio={studio} words={words} phone={phone} />
        </Shown>
        <Shown when={parts.layers === 'shown' || parts.layers === 'switch'}>
          <span className="hg-studio-tool-new" data-new={newView}>
            <IconButton
              label={view === 'top' ? words.threeDView : words.topView}
              onClick={() => onView(view === 'top' ? '3d' : 'top')}
            >
              <ShellGlyph name={view === 'top' ? 'box' : 'grid'} size="md" />
            </IconButton>
          </span>
        </Shown>
        <Shown when={parts.road === 'shown' && onRoad !== null} focusTo={pencil}>
          <span ref={roadAt} className="hg-studio-magnet">
            <IconButton label={words.roadTool} pressed={roadOpen} onClick={onRoad ?? undefined}>
              <ShellGlyph name="person-standing" size="md" tone="current" />
            </IconButton>
          </span>
        </Shown>
      </div>
      {zoomTools}
    </>
  );
});
