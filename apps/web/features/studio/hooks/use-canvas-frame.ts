'use client';
import { type FootHolder, type StudioScreen, useRoadSight } from '@heliogrid/data/react';
import { useEffect, useMemo } from 'react';
import { panelFrames } from '../components/canvas-foot';
import type { ChromeRoom } from './use-chrome-room';
import { useFacesFrame } from './use-faces-frame';
import { useNewestFrame, useSheetFraming } from './use-newest-frame';
import { useFrameFit } from './use-studio-slices';

/**
 * What the canvas asks the camera to frame (`StudioCanvas`): a roof that closes is framed in the
 * room between the bars, with the camera kept in the top view, where its lengths are set next; a
 * roof's sheet, Roofs or the picker frames the roofs above it; the size card frames its rectangle
 * once; a landing frames its own box; the road view in 3D frames the house with the photo's
 * camera, for the camera alone (`rigFit`): the sun's path and the roofs' picture keep the roofs'
 * own `fit`. The newest ask wins.
 */
export function useCanvasFrame(studio: StudioScreen, footHolder: FootHolder, room: ChromeRoom) {
  const { roofStep, arrowHeld } = studio;
  const said = roofStep.kind === 'idle' ? roofStep.said : null;
  // A roof's sheet, Roofs or the picker frames the roofs above it; a held arrow's frame waits.
  const panelUp = panelFrames(footHolder, studio);
  const sheetFraming = useSheetFraming(panelUp, studio.sheetFrame, room.bottom, arrowHeld);
  const closed = said?.kind === 'closed' ? said : null;
  // The size card opening frames its rectangle with the roofs, once: sliding then never moves the map.
  const typing = roofStep.kind === 'typing';
  const typingFrame = useMemo(() => (typing ? {} : null), [typing]);
  // The newest ask for a frame: a landing's own box is framed only while the landing is it.
  const facesFrame = useFacesFrame(roofStep, room);
  const sight = useRoadSight(studio.road, studio.view);
  const frameOn = useNewestFrame([
    sheetFraming,
    typingFrame,
    facesFrame,
    closed,
    studio.own.landed,
    sight?.ask ?? null,
  ]);
  // A later frame ends the landing, so the camera never flies back to it when that frame clears.
  const { landed } = studio.own;
  const { landingDone } = studio.ownMoves;
  useEffect(() => {
    if (landed !== null && frameOn !== landed) landingDone();
  }, [frameOn, landed, landingDone]);
  const [fit, reveal] = useFrameFit(studio, frameOn, [closed, sheetFraming]);
  // In the Objects step the aim rises to the tallest roof's top, where the things stand.
  const fitUpM = studio.objects.here
    ? Math.max(0, ...studio.scene.levels.map((level) => level.topM))
    : studio.fitUpM;
  const box = sight !== null && frameOn === sight.ask ? sight.box : null;
  const near = studio.objects.here;
  const rigFit = useMemo(() => {
    const framed = box === null ? fit : { ...box, upM: fitUpM };
    return framed === null || !near ? framed : { ...framed, upM: fitUpM, near };
  }, [box, fit, fitUpM, near]);
  return { fit, rigFit, reveal, frameOn };
}
