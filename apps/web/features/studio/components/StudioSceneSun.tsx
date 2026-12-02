'use client';
import type { ThemePalette } from '@heliogrid/theme';
import type { SunSkyShown } from '../hooks/use-sun-sky';
import type { ClearGround } from './camera-limits';
import { StudioSiteShade } from './StudioSiteShade';
import { StudioSunDay, StudioSunNow, type useSunPath, useSunRound } from './StudioSunSky';

/**
 * The sun's part of the scene while the time strip is open: the day's path, ghosts and hour dots,
 * drawn once for the day; the sun's disc with its time, which alone moves with a play; and — where
 * no scan stands round the roofs to cast its own — the height map's shadows, so nothing is shaded
 * twice.
 */
export function SceneSun({
  sunSky,
  path,
  free,
  clear,
  palette,
  scanShown,
  shade,
}: {
  sunSky: SunSkyShown | null;
  path: ReturnType<typeof useSunPath>;
  free: { readonly top: number; readonly bottom: number };
  clear: ClearGround | null;
  palette: ThemePalette;
  scanShown: boolean;
  /** How deep the shade on the picture is, of its full depth (`SceneLight.shade`). */
  shade: number;
}) {
  const { radiusM, place } = useSunRound(path, free, clear);
  if (sunSky === null) return null;
  const { sun } = sunSky.now;
  return (
    <>
      <StudioSunDay day={sunSky.day} pickDay={sunSky.pickDay} place={place} palette={palette} />
      {sun === null ? null : (
        <StudioSunNow
          sun={sun}
          time={sunSky.time}
          place={place}
          radiusM={radiusM}
          palette={palette}
        />
      )}
      {scanShown ? null : <StudioSiteShade {...sunSky.shade} shade={shade} />}
    </>
  );
}
