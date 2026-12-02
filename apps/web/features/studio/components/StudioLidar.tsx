'use client';
import type { FootHolder, SteadyStudio } from '@heliogrid/data/react';
import { LIDAR_LOOKS } from '@heliogrid/domain';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import { IconButton, LoadingBars, SegmentedControl, ShellGlyph, useFormat } from '@heliogrid/ui';
import { memo, type Ref, type RefObject, useRef } from 'react';
import { useLidarLookKept } from '../hooks/use-lidar-look-kept';
import { useLidarTipKept } from '../hooks/use-lidar-tip-kept';
import type { footRefsOf } from './canvas-foot';
import { StudioFootNote } from './StudioFootNote';
import { LidarFootMessage } from './StudioLidarFootMessage';
import { LidarKey } from './StudioLidarKey';
import { StudioLidarRows } from './StudioLidarRows';

/**
 * LiDAR's own parts in the studio's 3D view (`T-M05-002`, LiDAR made simple): its round button in
 * the right column, the head's × · Photo | Heights, the one instruction under the head, and the
 * foot — one note, the card on a phone, and the scan's waiting, unreached and absent states. Every
 * part is the studio's own: its round tools, its hint, its bar, its glass.
 */

interface LidarFacts {
  readonly studio: SteadyStudio;
  readonly words: StudioCanvasWords;
}

/** LiDAR is on in the 3D view: its head and foot take the studio's place. */
export const lidarShown = (studio: Pick<SteadyStudio, 'lidar' | 'view'>) =>
  studio.lidar.view.on && studio.view !== 'top';

/**
 * The right column's LiDAR button (glyph `building`): pressed while on. Where the place has no
 * height data it stays, dimmed, and a tap says why.
 */
export function LidarButton({
  studio,
  words,
  phone,
}: {
  readonly studio: Pick<SteadyStudio, 'lidar'>;
  readonly words: StudioCanvasWords;
  /** On a phone LiDAR opens with its rows closed, so the building has the full screen. */
  readonly phone: boolean;
}) {
  const { lidar } = studio;
  const none = lidar.scan === 'none';
  return (
    <IconButton
      label={none ? words.lidarNoData : words.lidar}
      pressed={lidar.view.on}
      aria-disabled={none ? true : undefined}
      onClick={none ? () => lidar.moves.why(!lidar.view.why) : () => lidar.moves.toggle(phone)}
    >
      <ShellGlyph name="building" size="md" />
    </IconButton>
  );
}

/** The head's start: × turns LiDAR off. */
export function LidarHeadStart({ studio, words }: LidarFacts) {
  return (
    <span className="hg-lidar-round">
      <IconButton label={words.lidarOff} onClick={studio.lidar.moves.off}>
        <ShellGlyph name="close" size="md" />
      </IconButton>
    </span>
  );
}

/**
 * The head's middle: Photo · Heights · Sunlight, once the scan is in; glyphs alone on a phone.
 * Sunlight's glyph is `bolt`: `sun` is the time strip's tool.
 */
export function LidarLooks({ studio, words, phone }: LidarFacts & { readonly phone: boolean }) {
  const { lidar } = studio;
  useLidarLookKept(lidar.view.look, lidar.moves.look, lidar.scan === 'in');
  if (lidar.scan !== 'in') return null;
  return (
    <div className="hg-lidar-looks">
      <SegmentedControl
        ariaLabel={words.lidarLook}
        iconOnly={phone}
        value={lidar.view.look}
        options={[
          { value: 'photo', label: words.lidarPhoto, glyph: 'image' },
          { value: 'heights', label: words.lidarHeights, glyph: 'storeys' },
          { value: 'sunlight', label: words.siteSunlight, glyph: 'bolt' },
        ]}
        onChange={(value) => {
          const look = LIDAR_LOOKS.find((one) => one === value);
          if (look !== undefined) lidar.moves.look(look);
        }}
      />
    </div>
  );
}

/**
 * Under the switch, one thing (the LiDAR board, L31): the instruction while there is one — the
 * opening hint, said once, or a live drag's — else the look's key. One line, short words.
 */
export function LidarHint({ studio, words }: LidarFacts) {
  const format = useFormat();
  const { lidar } = studio;
  useLidarTipKept(lidar);
  if (!lidarShown(studio) || lidar.scan !== 'in') return null;
  if (lidar.hint === null) {
    return (
      <div className="hg-lidar-under">
        <LidarKey studio={studio} words={words} />
      </div>
    );
  }
  const { hint } = lidar;
  const distance = hint.kind === 'moving' ? format.roofHeight(hint.metres, studio.units) : '';
  return (
    <p className="hg-studio-glass hg-studio-hint" role="status">
      {words.lidarHint(lidar.hint, distance)}
    </p>
  );
}

/** The scan on its way: the frame is there at once, and a card says what waits, its bars loading. */
function Waiting({
  words,
  holder,
}: Pick<LidarFacts, 'words'> & { readonly holder: RefObject<HTMLDivElement | null> }) {
  return (
    <div
      ref={holder}
      tabIndex={-1}
      className="hg-studio-glass hg-studio-view-panel hg-lidar-wait"
      role="status"
      aria-busy="true"
    >
      <strong>{words.lidarLoading}</strong>
      <LoadingBars bars={['text', 'text']} inBusyRegion />
    </div>
  );
}

/**
 * LiDAR's foot: the scan's waiting or unreached note, or LiDAR's one note, between the tool
 * columns. The time strip, the card on a phone and a roof's sheet hold the foot themselves.
 */
export function StudioLidarFoot({
  studio,
  words,
  footRef,
  aboveSun = false,
}: LidarFacts & {
  readonly footRef: Ref<HTMLDivElement> | null;
  /** The time strip holds the foot: LiDAR's notes stand above it, never instead of it. */
  readonly aboveSun?: boolean;
}) {
  const { lidar } = studio;
  const waiting = useRef<HTMLDivElement>(null);
  if (!lidarShown(studio)) return null;
  if (lidar.scan === 'coming') {
    return (
      <div ref={footRef} className="hg-lidar-foot" data-above-sun={aboveSun}>
        <Waiting words={words} holder={waiting} />
      </div>
    );
  }
  // The scan that did not open, and the one offline, are notes as every other at the foot: one
  // line, its tone, Try again after the words; no ×, since LiDAR shows nothing until it opens.
  if (lidar.scan === 'failed') {
    return (
      <div ref={footRef} className="hg-lidar-foot" data-above-sun={aboveSun}>
        <StudioFootNote
          className="hg-lidar-bar"
          tone="error"
          line={words.lidarFailed}
          act={{
            label: words.tryAgain,
            onPress: () => {
              lidar.moves.retryScan();
              // Try again leaves with its note: the focus goes to the waiting card in its place.
              requestAnimationFrame(() => waiting.current?.focus());
            },
          }}
          close={null}
        />
      </div>
    );
  }
  if (lidar.scan === 'unreached') {
    return (
      <div ref={footRef} className="hg-lidar-foot" data-above-sun={aboveSun}>
        <StudioFootNote
          className="hg-lidar-bar"
          tone="warning"
          line={words.lidarOfflineLine}
          act={{ label: words.tryAgain, onPress: studio.site.retry }}
          close={null}
        />
      </div>
    );
  }
  if (lidar.foot === null) return null;
  return (
    <div ref={footRef} className="hg-lidar-foot" data-above-sun={aboveSun}>
      <LidarFootMessage studio={studio} words={words} />
    </div>
  );
}

/**
 * Where the place has no height data (board frame 2): a tap on the dimmed button says why, between
 * the tool columns, until its × or the next tap on the map.
 */
export function LidarWhy({ studio, words }: LidarFacts) {
  const { lidar } = studio;
  if (!lidar.view.why || lidar.scan !== 'none') return null;
  return (
    <div className="hg-lidar-foot">
      <StudioFootNote
        className="hg-lidar-bar"
        tone="info"
        line={words.lidarNoDataLine}
        act={null}
        close={{ label: words.lidarHide, onPress: () => lidar.moves.why(false) }}
      />
    </div>
  );
}

/** LiDAR's parts over the canvas: its foot where LiDAR holds it, and why it is off. */
export const StudioLidarParts = memo(function StudioLidarParts({
  studio,
  words,
  holder,
  foot,
}: LidarFacts & {
  readonly holder: FootHolder;
  readonly foot: ReturnType<typeof footRefsOf>;
}) {
  return (
    <>
      {holder === 'rows' ? (
        <StudioLidarRows studio={studio} words={words} atFoot footRef={foot.rows} />
      ) : null}
      {holder === 'lidar' ? (
        <StudioLidarFoot studio={studio} words={words} footRef={foot.lidar} />
      ) : holder === 'sun' && lidarShown(studio) ? (
        // The time strip holds the foot while LiDAR is on: its notes stand above the bar.
        <StudioLidarFoot studio={studio} words={words} footRef={null} aboveSun />
      ) : null}
      {lidarShown(studio) ? null : <LidarWhy studio={studio} words={words} />}
    </>
  );
});
