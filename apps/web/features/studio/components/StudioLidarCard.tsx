'use client';
import type { SteadyStudio } from '@heliogrid/data/react';
import {
  LINE_UP_LIFT_MAX_M,
  LINE_UP_STEP_M,
  SEE_THROUGH_MAX,
  SEE_THROUGH_STEP,
} from '@heliogrid/domain';
import { type StudioCanvasWords, sliderWords } from '@heliogrid/i18n';
import { useTranslate } from '@heliogrid/i18n/react';
import { Button, IconButton, ShellGlyph, Slider, useFormat } from '@heliogrid/ui';
import { type Ref, useEffect, useId } from 'react';
import { LidarKeyChip, StudioLidarKey } from './StudioLidarKey';
import { StudioPanelHead } from './StudioPanelHead';

const PER_CENT = 100;

interface CardFacts {
  readonly studio: SteadyStudio;
  readonly words: StudioCanvasWords;
}

/** The card is shown: LiDAR on in 3D, the scan in. */
const cardShown = (studio: SteadyStudio) =>
  studio.lidar.view.on && studio.view !== 'top' && studio.lidar.scan === 'in';

/**
 * The card's button (`T-M05-002`, R10), first in LiDAR's column under ×, while the card is folded;
 * beside it, while colours show, the key chip (M8).
 */
export function LidarCardButton({
  studio,
  words,
  phone,
}: CardFacts & {
  /** A phone-width screen: the card stands at the foot; the width can change while LiDAR is on. */
  readonly phone: boolean;
}) {
  const { lidar } = studio;
  const { cardPlace } = lidar.moves;
  useEffect(() => cardPlace(phone), [phone, cardPlace]);
  if (!cardShown(studio) || lidar.view.card) return null;
  return (
    <span className="hg-lidar-card-button">
      <IconButton
        label={words.lidarCardOpen}
        pressed={lidar.view.sunlight}
        onClick={() => lidar.moves.card(true)}
      >
        <ShellGlyph name="sliders" size="md" />
      </IconButton>
      <LidarKeyChip studio={studio} words={words} />
    </span>
  );
}

/**
 * Scan height (`T-M05-002`, R6): the whole scan up or down while the slider moves, 10 cm steps, up
 * to 3 m each way, the card's full width; under it, that the shade times and Sunlight change with it
 * (D5), and "Back to automatic" only once it is changed. Its sideways line-up lives in the top view
 * alone (R5).
 */
function ScanHeight({ studio, words }: CardFacts) {
  const t = useTranslate();
  const format = useFormat();
  const { lidar, site } = studio;
  const own = site.automatic?.lift ?? 0;
  const lift = lidar.lineUp.lift;
  const changed = Math.abs(lift - own) >= LINE_UP_STEP_M / 2;
  return (
    <div className="hg-lidar-scan-height">
      <Slider
        value={lift}
        min={-LINE_UP_LIFT_MAX_M}
        max={LINE_UP_LIFT_MAX_M}
        step={LINE_UP_STEP_M}
        label={words.lidarScanHeight}
        format={(metres) => format.fineLength(metres, studio.units)}
        words={sliderWords(t)}
        onInput={(metres) => lidar.moves.liftMap(metres, false)}
        onCommit={(metres) => lidar.moves.liftMap(metres, true)}
      />
      <p className="hg-lidar-scan-note">{words.lidarScanHeightNote}</p>
      {changed ? (
        <Button variant="ghost" size="sm" onClick={() => lidar.moves.liftMap(own, true)}>
          {words.siteMapBack}
        </Button>
      ) : null}
    </div>
  );
}

/**
 * The LiDAR card (`T-M05-002`, R3, R9): Sunlight on or off in one tap, See-through, Scan height and
 * the key. On
 * a wide screen it stands at the top's end; on a phone it comes up from the foot in the time bar's
 * place, and its fold or a tap on a roof puts it away.
 */
export function StudioLidarCard({
  studio,
  words,
  atFoot,
  footRef,
}: CardFacts & {
  /** On a phone: the card holds the foot. */
  readonly atFoot: boolean;
  readonly footRef: Ref<HTMLDivElement> | null;
}) {
  const t = useTranslate();
  const format = useFormat();
  const title = useId();
  const { lidar } = studio;
  const { view, moves } = lidar;
  if (!cardShown(studio) || !view.card || view.cardAtFoot !== atFoot) return null;
  return (
    <div ref={footRef} className="hg-lidar-card-holder" data-foot={atFoot}>
      <section
        className="hg-studio-glass hg-studio-view-panel hg-lidar-card"
        aria-labelledby={title}
      >
        <StudioPanelHead
          id={title}
          title={words.lidar}
          closeLabel={words.lidarCardFold}
          onClose={() => moves.card(false)}
        />
        <Button
          variant={view.sunlight ? 'primary' : 'secondary'}
          size="sm"
          fullWidth
          icon={<ShellGlyph name="sun" size="sm" tone="current" />}
          aria-pressed={view.sunlight}
          onClick={() => moves.sunlight(!view.sunlight)}
        >
          {words.siteSunlight}
        </Button>
        <Slider
          value={Math.round(view.seeThrough * PER_CENT)}
          min={0}
          max={SEE_THROUGH_MAX * PER_CENT}
          step={SEE_THROUGH_STEP * PER_CENT}
          label={words.siteSeeThrough}
          format={(value) => words.sitePercent(format.number(value))}
          words={sliderWords(t)}
          onInput={(value) => moves.seeThrough(value / PER_CENT)}
        />
        {lidar.canEdit ? <ScanHeight studio={studio} words={words} /> : null}
        <StudioLidarKey studio={studio} words={words} />
      </section>
    </div>
  );
}
