import { describe, expect, it } from 'vitest';
import { sceneLightOf, sceneSkyOf } from '../../src/studio/sun-light';

/**
 * The sky and the light by the sun's height (`T-M05-002`, S2.3, R13, R17, H9): warm and long when
 * low, white and short when high, a dusk after sunset — and never a black scene.
 */
describe('the sky by the sun’s height', () => {
  it.each([
    ['high: the day’s sky', 40, { from: 'dawn', to: 'day', share: 1 }],
    ['at 11°: half way from dawn to day', 11, { from: 'dawn', to: 'day', share: 0.5 }],
    ['on the horizon: dawn’s warm sky', 0.001, { from: 'dawn', to: 'day', share: 0 }],
    ['just set: dusk', 0, { from: 'dusk', to: 'night', share: 0 }],
    ['6° under: half way to night', -6, { from: 'dusk', to: 'night', share: 0.5 }],
    ['deep under: night', -30, { from: 'dusk', to: 'night', share: 1 }],
  ] as const)('%s', (_, elevation, sky) => {
    const shown = sceneSkyOf(elevation);
    expect([shown.from, shown.to]).toEqual([sky.from, sky.to]);
    expect(shown.share).toBeCloseTo(sky.share, 2);
  });
});

describe('the light by the sun’s height', () => {
  it.each([
    ['high: full sun, no warmth, shadows', 60, { sun: 1, warmth: 0, shadows: true }],
    ['25° up: the sun is full and white', 25, { sun: 1, warmth: 0, shadows: true }],
    ['5° up: warm, weaker, shadows long', 5, { sun: 0.57, warmth: 0.8, shadows: true }],
    ['set: a warm glow, no shadows', -1, { sun: 0.14, warmth: 1, shadows: false }],
  ] as const)('%s', (_, elevation, light) => {
    const lit = sceneLightOf(elevation);
    expect(lit.sun).toBeCloseTo(light.sun, 2);
    expect(lit.warmth).toBeCloseTo(light.warmth, 2);
    expect(lit.shadows).toBe(light.shadows);
  });

  it('never black: from deep night to noon the sky’s light keeps its floor', () => {
    for (let elevation = -30; elevation <= 90; elevation += 0.5) {
      expect(sceneLightOf(elevation).sky).toBeGreaterThanOrEqual(0.7);
    }
  });
});
