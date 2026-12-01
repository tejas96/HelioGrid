'use client';
import type { LidarLook } from '@heliogrid/domain';
import { useEffect, useRef } from 'react';

/** Where the device keeps LiDAR's last look. */
const KEY = 'hg.studio.lidar-look';

const kept = (): LidarLook | null => {
  try {
    const look = window.localStorage.getItem(KEY);
    return look === 'heights' || look === 'photo' ? look : null;
  } catch {
    // A private window or blocked storage: Photo, the first look, every time.
    return null;
  }
};

/**
 * The device remembers LiDAR's last look (`T-M05-002`, R2): Photo is the first look; once a person
 * picks Heights, the next opening on this device starts there. The platform's own storage, so the
 * phone's studio, which is this web studio in a web view, keeps it too.
 */
export function useLidarLookKept(look: LidarLook, pick: (look: LidarLook) => void) {
  const read = useRef(false);
  // biome-ignore lint/correctness/useExhaustiveDependencies: read once, as the looks first show
  useEffect(() => {
    read.current = true;
    const last = kept();
    if (last !== null && last !== look) pick(last);
  }, []);
  useEffect(() => {
    if (!read.current) return;
    try {
      window.localStorage.setItem(KEY, look);
    } catch {
      // Blocked storage: the look is kept for this opening only.
    }
  }, [look]);
}
