'use client';
import type { LidarScreen } from '@heliogrid/data/react';
import { useCoachMarks } from '@heliogrid/ui';
import { useEffect, useRef } from 'react';

/** The coach mark's own key for LiDAR's opening hint. */
const TIP = 'studio.lidar-hint';

/**
 * LiDAR's opening hint is said once on a device (`T-M05-002`, L1), for an editor and a reader: the
 * app's own first-run store (`useCoachMarks`) keeps that it was seen. Seen before, the view starts
 * with the hint gone; the first press while it shows keeps it gone on this device.
 */
export function useLidarTipKept(lidar: Pick<LidarScreen, 'view' | 'hint' | 'moves'>) {
  const { seen, dismiss } = useCoachMarks(TIP);
  const { tipGone } = lidar.view;
  const { pressed } = lidar.moves;
  const tip = lidar.hint?.kind === 'open' || lidar.hint?.kind === 'reader';
  const said = useRef(false);
  useEffect(() => {
    if (seen && !tipGone) pressed();
  }, [seen, tipGone, pressed]);
  // A press before the hint ever showed (the scan still on its way) is not a hint seen.
  useEffect(() => {
    if (tip) said.current = true;
  }, [tip]);
  useEffect(() => {
    if (tipGone && said.current && !seen) dismiss();
  }, [tipGone, seen, dismiss]);
}
