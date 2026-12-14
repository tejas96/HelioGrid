'use client';
import type { StudioScreen } from '@heliogrid/data/react';
import { type RefObject, useEffect, useState } from 'react';
import type { GroundBox } from '../components/camera-poses';
import type { StudioDrive } from '../components/StudioCameraRig';
import { pointerScaleAt } from '../snap-reach';
import type { ChromeRoom } from './use-chrome-room';

/** The ground past the row's ends the camera frames, in metres: alone, and with its ends to pull. */
const ROOM_M = 1;
const ENDS_ROOM_M = 2.5;
/** A panel is at least a finger wide on the screen: of a longer row the camera frames its middle. */
const FINGER_PX = 44;
/** A row a finger drags comes as close as this deep on the screen. */
const ROW_PX = 60;
/** A frame that brings it less near than this changes nothing. */
const NEARER = 0.85;

const middleOf = (places: readonly number[]): number =>
  (Math.min(...places) + Math.max(...places)) / 2;

export interface RowFrame {
  readonly ask: object;
  readonly box: GroundBox;
  readonly upM: number;
}

interface RowInView {
  readonly middle: { readonly east: number; readonly north: number; readonly up: number };
  /** From its middle to its farthest corner, how deep it is and how wide one panel, in metres. */
  readonly halfM: number;
  readonly deepM: number;
  readonly panelM: number;
}

function rowInView({ panelsDrawn }: StudioScreen): RowInView | null {
  const { hand } = panelsDrawn;
  const corners = hand?.outline.flat() ?? [];
  const [a, , c] = corners;
  if (hand === null || a === undefined || c === undefined) return null;
  const middle = {
    east: middleOf(corners.map((corner) => corner.east)),
    north: middleOf(corners.map((corner) => corner.north)),
    up: Math.max(...corners.map((corner) => corner.up)),
  };
  const away = corners.map((at) => Math.hypot(at.east - middle.east, at.north - middle.north));
  return {
    middle,
    halfM: Math.max(...away),
    deepM: hand.row.size.upM,
    panelM: hand.row.size.alongM,
  };
}

/** Half of the ground to show so that − and + stand on panels a finger can tell apart. */
const closeToPanels = ({ halfM, panelM }: RowInView): number =>
  Math.min(halfM + ROOM_M, ((window.innerWidth / FINGER_PX) * panelM) / 2);

/**
 * Half of the ground to show where a finger is to drag a row thinner than itself; `null` where it is
 * thick enough, or a mouse has it.
 */
function closeToRow({ halfM, deepM }: RowInView, metresPerPixel: number): number | null {
  if (!window.matchMedia('(pointer: coarse)').matches) return null;
  if (deepM / metresPerPixel >= FINGER_PX) return null;
  const half = Math.max(((window.innerWidth / ROW_PX) * deepM) / 2, halfM + ENDS_ROOM_M);
  return half < ((window.innerWidth * metresPerPixel) / 2) * NEARER ? half : null;
}

/** The middle of the map that no bar covers, in client pixels, and half of its two sides. */
const openMap = ({ top, bottom, start }: ChromeRoom) => ({
  x: (start + window.innerWidth) / 2,
  y: (top + window.innerHeight - bottom) / 2,
  halfWide: (window.innerWidth - start) / 2,
  halfTall: (window.innerHeight - top - bottom) / 2,
});

/**
 * Half of the ground to show at the zoom there is, for a row picked in the list that lies out of sight in
 * the top view; `null` where it shows.
 */
function backInView(
  { middle }: RowInView,
  drive: StudioDrive | null,
  open: ReturnType<typeof openMap>,
  metresPerPixel: number,
): number | null {
  const look = drive?.flat === true ? drive.groundAt(open.x, open.y, 0) : null;
  if (look === null) return null;
  const shows =
    Math.abs(middle.east - look.east) < open.halfWide * metresPerPixel &&
    Math.abs(middle.north - look.north) < open.halfTall * metresPerPixel;
  return shows ? null : Math.min(open.halfWide, open.halfTall) * metresPerPixel;
}

/**
 * The camera comes close to the row in hand (`T-M05-004`, S23, S24) where a finger could not hold it:
 * a row thinner than a finger as it is picked, and one whose panels are taken out and put in; and goes to
 * one picked out of sight. One ask as each begins; `null` while there is none. It stands until the row is
 * let go: the roofs are then whole in view again.
 */
export function useRowFrame(
  studio: StudioScreen,
  drive: RefObject<StudioDrive | null>,
  room: ChromeRoom,
): RowFrame | null {
  const { row, picking } = studio.panels;
  // Several rows are picked on the whole roofs.
  const key = row === null || picking ? null : `${row.mode} ${row.id}`;
  const [frame, setFrame] = useState<RowFrame | null>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the row as it is when it is picked: a panel more or less, or a drag, never moves the map
  useEffect(() => {
    const at = key === null ? null : rowInView(studio);
    if (at === null) {
      setFrame(null);
      return;
    }
    const open = openMap(room);
    const scale = pointerScaleAt(drive.current, open.x, open.y, true)?.metresPerPixel ?? null;
    const panels = key?.startsWith('panels') === true;
    const near =
      scale === null ? null : (closeToRow(at, scale) ?? backInView(at, drive.current, open, scale));
    const half = panels ? closeToPanels(at) : near;
    // Near enough as it is: a second row picked beside the first never sends the camera away again.
    if (half === null) return;
    const { east, north, up } = at.middle;
    setFrame({
      ask: {},
      box: { west: east - half, east: east + half, south: north - half, north: north + half },
      // In the top view the row lies flat on the map.
      upM: studio.view === 'top' ? 0 : up,
    });
  }, [key, drive]);
  return frame;
}
