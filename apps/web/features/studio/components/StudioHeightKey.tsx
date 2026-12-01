'use client';
import type { TranslatedText } from '@heliogrid/contracts';
import { LoadingBars } from '@heliogrid/ui';

/**
 * LiDAR's key (`T-M05-002g`, board frames 5 and 7): its name, the colours low to high, and the two
 * ends — heights in the reader's units, or the share of the year's sun — and the credit of the
 * data the ends come from.
 */
export function StudioHeightKey({
  name,
  sun,
  ends,
  inPanel,
  credit,
}: {
  name: TranslatedText;
  /** Sunlight's key, else the heights'. */
  sun: boolean;
  /** The two ends; `null` while they are still worked out: a loading line stands in for them. */
  ends: { readonly low: string; readonly high: string } | null;
  /** Inside a panel, under the switch it belongs to; else on the map. */
  inPanel: boolean;
  /** The credit of the data its ends come from, as its owner words it; none with none. */
  credit?: TranslatedText;
}) {
  return (
    <div
      className={inPanel ? 'hg-studio-key' : 'hg-studio-key hg-studio-glass'}
      data-in={inPanel ? 'panel' : 'map'}
      data-sun={sun}
      aria-busy={ends === null}
    >
      <span
        className="hg-studio-key-scale"
        role="img"
        aria-label={ends === null ? name : `${name}: ${ends.low} – ${ends.high}`}
      >
        {inPanel ? null : <span className="hg-studio-key-name">{name}</span>}
        <span className="hg-studio-key-bar" />
        {ends === null ? null : (
          <span className="hg-studio-key-ends">
            <span>{ends.low}</span>
            <span>{ends.high}</span>
          </span>
        )}
      </span>
      {ends === null ? <LoadingBars bars={['text']} inBusyRegion /> : null}
      {credit === undefined ? null : <span className="hg-studio-key-credit">{credit}</span>}
    </div>
  );
}
