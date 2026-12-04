'use client';
import {
  SUN_STEP_MS,
  type SunBarView,
  type SunPick,
  sunNextHour,
  sunPlayedTo,
} from '@heliogrid/domain';
import { useEffect, useInsertionEffect, useRef } from 'react';

/** One frame of play moves the sun at most this long: a frame over it is a pause, not a leap. */
const PLAY_FRAME_MAX_MS = 100;

/** Plays the day: each frame moves the sun on, or under Reduce Motion each second an hour. */
export function useSunPlay(
  view: SunBarView | null,
  timeZone: string | null,
  playing: { still: boolean } | null,
  change: (to: (pick: SunPick) => SunPick) => void,
  stop: () => void,
) {
  const line = view?.line ?? null;
  // The day's line, its zone and the stop as they are now, read by each tick the effect runs.
  const live = useRef({ line, timeZone, stop });
  useInsertionEffect(() => {
    live.current = { line, timeZone, stop };
  });
  const on = playing !== null && line !== null;
  const still = playing?.still ?? false;
  useEffect(() => {
    if (!on) return;
    const step = (to: (at: SunPick, now: NonNullable<SunBarView['line']>) => number) => {
      const { line: now, stop: end } = live.current;
      if (now === null) return;
      change((at) => {
        const atMs = to(at, now);
        if (atMs >= now.toMs) end();
        return { ...at, atMs };
      });
    };
    if (still) {
      const timer = setInterval(() => {
        const zone = live.current.timeZone;
        if (zone !== null) step((at, now) => sunNextHour(now, at.atMs, zone));
      }, SUN_STEP_MS);
      return () => clearInterval(timer);
    }
    let frame = 0;
    let last: number | null = null;
    const tick = (time: number) => {
      // A long gap — a tab away, a stalled frame — moves the sun one frame's worth, never on to sunset.
      const gap = last === null ? 0 : Math.min(PLAY_FRAME_MAX_MS, time - last);
      last = time;
      step((at, now) => sunPlayedTo(now, at.atMs, gap));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [on, still, change]);
}
