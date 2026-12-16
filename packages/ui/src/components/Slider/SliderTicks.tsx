import { useLayoutEffect } from 'react';
import { useOwnWidth } from '../../primitives/use-own-width';
import type { SliderTick } from './Slider.types';
import { wordsApart } from './slider-math';

/** Half the knob's width (`Slider.css`, the thumb's 22px): its centre's inset at either end. */
export const KNOB_HALF_PX = 11;
/** Two ticks' words keep this far apart, in CSS pixels. */
const WORDS_GAP_PX = 8;

/** Where the knob's middle stands for a share of the range: a tick, its word and the mark stand there too. */
export const underKnob = (percent: number) =>
  `calc(${KNOB_HALF_PX}px + (100% - ${2 * KNOB_HALF_PX}px) * ${percent / 100})`;

/**
 * Each named tick's word under the track, under its tick. Two ticks close together would lay their
 * words on each other: once laid out, and again as the row resizes, the words are measured and moved
 * apart by the least, inside the row (`wordsApart`). Before that, and with no script, each stands
 * centred under its tick.
 */
export function SliderTicks({
  named,
}: {
  named: readonly { readonly tick: SliderTick; readonly percent: number }[];
}) {
  const [row, width] = useOwnWidth();
  const placesKey = named.map(({ tick, percent }) => `${percent}:${tick.label ?? ''}`).join('|');
  // biome-ignore lint/correctness/useExhaustiveDependencies: new words, new places or a new width lay them again
  useLayoutEffect(() => {
    const box = row.current;
    if (box === null) return;
    const words = [...box.children].filter((node) => node instanceof HTMLElement);
    const room = box.clientWidth;
    const centres = named.map(
      ({ percent }) => KNOB_HALF_PX + (room - 2 * KNOB_HALF_PX) * (percent / 100),
    );
    const lefts = wordsApart(
      centres,
      words.map((word) => word.offsetWidth),
      room,
      WORDS_GAP_PX,
    );
    words.forEach((word, i) => {
      word.style.left = `${lefts[i] ?? 0}px`;
      word.style.transform = 'none';
    });
  }, [placesKey, width]);
  return (
    <div ref={row} className="hg-slider-ticks" aria-hidden="true">
      {named.map(({ tick, percent: at }) => (
        <span key={tick.value} className="hg-slider-tick-word" style={{ left: underKnob(at) }}>
          {tick.label}
        </span>
      ))}
    </div>
  );
}
