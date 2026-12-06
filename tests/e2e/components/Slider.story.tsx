import type { TranslatedText } from '@heliogrid/contracts';
import { createTranslator, sliderWords } from '@heliogrid/i18n';
import { Slider } from '@heliogrid/ui';
import { useState } from 'react';

const en = await createTranslator('en');
const words = sliderWords(en.t);

/**
 * A slider as a screen holds it: the value lives here and moves on every `onInput`; the live
 * value and the counts of inputs and commits are written on the frame, where a spec reads them.
 */
export function HeldSlider({
  label,
  initial,
  min,
  max,
  step,
}: {
  label: TranslatedText;
  initial: number;
  min: number;
  max: number;
  step: number;
}) {
  const [value, setValue] = useState(initial);
  const [commits, setCommits] = useState(0);
  const [inputs, setInputs] = useState(0);
  return (
    <div data-value={value} data-commits={commits} data-inputs={inputs} style={{ inlineSize: 320 }}>
      <Slider
        label={label}
        value={value}
        min={min}
        max={max}
        step={step}
        words={words}
        onInput={(next) => {
          setValue(next);
          setInputs((count) => count + 1);
        }}
        onCommit={(next) => {
          setValue(next);
          setCommits((count) => count + 1);
        }}
      />
    </div>
  );
}
