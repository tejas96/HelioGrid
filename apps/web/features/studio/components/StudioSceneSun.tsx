'use client';
import type { ThemePalette } from '@heliogrid/theme';
import type { SunSkyShown } from '../hooks/use-sun-sky';
import { StudioSiteShade } from './StudioSiteShade';
import { StudioSunSky, type useSunPath } from './StudioSunSky';

/**
 * The sun's part of the scene while its bar is open: its path and disc, and — where no scan stands
 * round the roofs to cast its own — the height map's shadows, so nothing is shaded twice.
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
  clear: Parameters<typeof StudioSunSky>[0]['clear'];
  palette: ThemePalette;
  scanShown: boolean;
  /** How deep the shade on the picture is, of its full depth (`SceneLight.shade`). */
  shade: number;
}) {
  if (sunSky === null) return null;
  return (
    <>
      <StudioSunSky
        {...sunSky}
        {...path.room}
        frame={path.frame}
        free={free}
        clear={clear}
        palette={palette}
      />
      {scanShown ? null : <StudioSiteShade {...sunSky.shade} shade={shade} />}
    </>
  );
}
