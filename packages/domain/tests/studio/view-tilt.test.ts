import { describe, expect, it } from 'vitest';
import { frameHoldsAt, VIEW_TILT_LOWEST, VIEW_TILT_MAX } from '../../src/studio/view-moves';

/** How low the 3D camera may tilt, and when a frame's distance stops holding (owner, ground view). */

describe('how low the 3D camera goes', () => {
  const degrees = (radians: number) => Math.round((radians * 180) / Math.PI);

  it('tilts down to near level, so a person sees the house from the front, as from the ground', () => {
    expect(degrees(VIEW_TILT_LOWEST)).toBe(85);
  });

  it('lets a side view and the sun view, which stand higher, be tilted lower still', () => {
    expect(VIEW_TILT_MAX).toBeLessThan(VIEW_TILT_LOWEST);
  });
});

describe('frameHoldsAt — the distance a view was flown to, as a limit', () => {
  const opened = (46 * Math.PI) / 180;

  it('holds at the tilt the view opened at, and higher', () => {
    expect(frameHoldsAt(opened, opened)).toBe(true);
    expect(frameHoldsAt((30 * Math.PI) / 180, opened)).toBe(true);
  });

  it('holds through a tilt too small to see', () => {
    expect(frameHoldsAt(opened + 0.004, opened)).toBe(true);
  });

  it('stops holding once the person tilts lower: the camera would stand off the picture', () => {
    expect(frameHoldsAt((85 * Math.PI) / 180, opened)).toBe(false);
  });

  it('never holds below the tilt the views open at, though the frame was flown lower', () => {
    // A sheet closed, or the sun view left, flies a frame at the person's own low tilt.
    const low = (85 * Math.PI) / 180;
    expect(frameHoldsAt(low, low)).toBe(false);
    expect(frameHoldsAt(VIEW_TILT_MAX, low)).toBe(true);
  });
});
