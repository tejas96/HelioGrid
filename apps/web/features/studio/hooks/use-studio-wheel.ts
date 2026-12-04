'use client';
import type { StudioView, WheelReading, WheelUnit } from '@heliogrid/domain';
// biome-ignore lint/plugin: the web's three.js camera alone reads its own wheel; the phone opens the studio in its web view
import { wheelReading, wheelZoomFactor, zoomFollowsPointer } from '@heliogrid/domain';
import CameraControlsImpl from 'camera-controls';
import { type RefObject, useEffect, useRef } from 'react';
import type { StudioDrive } from '../components/camera-drive';
import { zoomRigAbout } from '../components/camera-moves';

const { ACTION } = CameraControlsImpl;

/** Wheel events closer together than this belong to one gesture, which keeps its first reading. */
const GESTURE_GAP_MS = 200;

/** WebKit's pinch, which zooms the page unless held: the map's own pinch runs on touch events. */
const WEBKIT_PINCH = ['gesturestart', 'gesturechange', 'gestureend'] as const;

/**
 * The page is already zoomed (a pinch from before the studio held it, which a browser keeps across
 * a reload): the next pinch is the browser's, so the person can pinch back out.
 */
const pageZoomed = () => (window.visualViewport?.scale ?? 1) > 1;

/** What a wheel event counts its step in. */
const UNIT_OF: Readonly<Record<number, WheelUnit>> = {
  [WheelEvent.DOM_DELTA_PIXEL]: 'pixel',
  [WheelEvent.DOM_DELTA_LINE]: 'line',
  [WheelEvent.DOM_DELTA_PAGE]: 'page',
};

/**
 * The wheel on the map, as a map works: a mouse wheel, a smooth wheel and a two-finger swipe up or
 * down zoom alike, by the same gentle step whatever the device, the display's scale or the page's
 * zoom makes of it (`wheelReading`, `wheelZoomFactor`); a pinch (which a browser sends as a wheel
 * with Ctrl held) zooms too; a swipe more sideways than up or down moves the map. On the flat map
 * a zoom is about the pointer or the fingers; in 3D straight in and out, the middle of the screen
 * kept (`zoomFollowsPointer`). The zoom is the studio's own (`zoomAt`), inside the camera's
 * limits: the camera library would turn a pinch into a lens zoom its distance limits never see,
 * and counts a wheel's step by the system it runs on. A pinch anywhere on the studio — over a bar
 * or a button too — zooms the map, never the page: WebKit's own pinch (`gesture*`, Safari and the
 * phone's web view) is held as well.
 */
export function useStudioWheel(
  rig: RefObject<CameraControlsImpl | null>,
  map: HTMLElement | null,
  /** The page's own reads of the camera: the ground under a point of the page. */
  drive: RefObject<StudioDrive | null>,
  how: {
    /** Reduce Motion: a zoom is set at once. */
    readonly still: boolean;
    /** The view in hand: a zoom follows the pointer on the map alone (`zoomFollowsPointer`). */
    readonly view: StudioView;
  },
  invalidate: () => void,
  /** The person moved the view: loading leaves it where they put it. */
  touched: () => void,
): void {
  /** Zooms the map about a point of the page: `factor` times as far, over 1 out, under 1 in. */
  const { still } = how;
  const atPointer = zoomFollowsPointer(how.view);
  const zoomAt = (clientX: number, clientY: number, factor: number) => {
    const controls = rig.current;
    // No ground to zoom about: the camera zooms about the point it looks at.
    const under = (upM: number) =>
      atPointer ? (drive.current?.groundAt(clientX, clientY, upM) ?? null) : null;
    if (controls !== null && zoomRigAbout(controls, under, factor, !still)) invalidate();
  };
  // The newest zoom, read by the listener the effect set once.
  const zoom = useRef(zoomAt);
  useEffect(() => {
    zoom.current = zoomAt;
  });
  useEffect(() => {
    // The whole studio, its bars and buttons over the map included: a pinch there is the map's.
    const host = map?.closest<HTMLElement>('.hg-studio');
    if (map === null || host == null) return;
    let gesture: { reading: WheelReading; at: number } | null = null;
    /** One gesture keeps its first reading, so a sideways swipe's tail never turns into a zoom. */
    const readingFor = (event: WheelEvent): WheelReading => {
      const last = gesture;
      const reading =
        last !== null && event.timeStamp - last.at < GESTURE_GAP_MS
          ? last.reading
          : wheelReading(event);
      gesture = { reading, at: event.timeStamp };
      return reading;
    };
    const zoomBy = (event: WheelEvent) => {
      event.preventDefault();
      event.stopPropagation();
      const unit = UNIT_OF[event.deltaMode] ?? 'pixel';
      touched();
      zoom.current(event.clientX, event.clientY, wheelZoomFactor(event.deltaY, unit));
    };
    /** A pinch zooms the map; on a zoomed page it is the browser's, and the camera never hears it. */
    const pinched = (event: WheelEvent) => {
      if (pageZoomed()) event.stopPropagation();
      else zoomBy(event);
    };
    /** The library moves the map by a sideways swipe, inside the same limits: over the map only. */
    const panned = (event: WheelEvent, controls: CameraControlsImpl) => {
      if (event.target === map) touched();
      controls.mouseButtons.wheel = ACTION.TRUCK;
    };
    const heard = (event: WheelEvent) => {
      const controls = rig.current;
      if (controls === null) return;
      if (event.ctrlKey) pinched(event);
      else if (readingFor(event) === 'pan') panned(event, controls);
      // Over the map a wheel zooms it; over a bar or a sheet a wheel is that part's own scroll.
      else if (event.target === map) zoomBy(event);
    };
    const held = (event: Event) => {
      if (!pageZoomed()) event.preventDefault();
    };
    // On the studio, while the event comes down: before the camera library hears it.
    host.addEventListener('wheel', heard, { capture: true, passive: false });
    for (const kind of WEBKIT_PINCH) host.addEventListener(kind, held, { passive: false });
    return () => {
      host.removeEventListener('wheel', heard, { capture: true });
      for (const kind of WEBKIT_PINCH) host.removeEventListener(kind, held);
    };
  }, [rig, map, touched]);
}
