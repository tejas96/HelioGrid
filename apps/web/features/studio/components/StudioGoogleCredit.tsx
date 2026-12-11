'use client';
import { groundCreditOf, type SkyGroundLaid, type StudioScreen } from '@heliogrid/data/react';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import { memo, useMemo, useState } from 'react';
import type { GroundTold } from './StudioSceneGround';

/** Google's logo file (its attribution assets, drawn at 4×): white with a dark outline, for a busy map. */
const LOGO = '/studio/google-maps-logo.png';
/** The logo file's own size, in CSS pixels; it is drawn 16 to 19 px tall (Google's rule). */
const LOGO_WIDTH = 105;
const LOGO_HEIGHT = 22;

/**
 * Google's credit on the map (`T-M05-002`; the owner's pick B of 11 Dec 2026, Google's own place):
 * its logo and its imagery line for what shows, in full, at the map's bottom right beside the zoom
 * buttons — never under the foot's bar or the picture chip. The line follows the zooms on screen.
 * Only on the ground plan: today's fallback picture keeps its credit in the picture panel.
 */
export const StudioGoogleCredit = memo(function StudioGoogleCredit({
  ground,
  zooms,
  words,
}: {
  ground: SkyGroundLaid | null;
  /** The zooms on screen past the wide picture's (`StudioSkyGround`). */
  zooms: readonly number[];
  words: StudioCanvasWords;
}) {
  if (ground === null) return null;
  const line = groundCreditOf(ground, zooms);
  return (
    <p className="hg-studio-credit">
      <span className="hg-studio-credit-line">{line}</span>
      {/* biome-ignore lint/performance/noImgElement: Google's own logo file, drawn at its own size */}
      <img
        className="hg-studio-credit-logo"
        src={LOGO}
        alt={words.googleMaps}
        width={LOGO_WIDTH}
        height={LOGO_HEIGHT}
      />
    </p>
  );
});

/**
 * Google's credit for the canvas: the part beside the zoom buttons, and what the ground plan's
 * layers tell it — the zooms on screen, which Google's line follows, and a refused wide picture,
 * which falls back to today's sky picture for this opening.
 */
export function useGoogleCredit(studio: StudioScreen, words: StudioCanvasWords) {
  const [zooms, setZooms] = useState<readonly number[]>([]);
  const ground = studio.picture.kind === 'sky' ? studio.picture.ground : null;
  const credit = useMemo(
    () => <StudioGoogleCredit ground={ground} zooms={zooms} words={words} />,
    [ground, zooms, words],
  );
  const { refuseGround } = studio;
  const told = useMemo<GroundTold>(
    () => ({ onFailed: refuseGround, onShownZooms: setZooms }),
    [refuseGround],
  );
  return { credit, told };
}
