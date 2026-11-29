import type { TranslatedText } from '@heliogrid/contracts';
import type { TenantSegment, WhatYouSellQuestion } from '@heliogrid/domain';
import { useEffect, useInsertionEffect, useRef } from 'react';
import type { ShellGlyphName } from '../AppShell/AppShell.types';
import type { SetupWhatYouSellWords } from './SetupWhatYouSell.types';

/** A question a refusal marks, with the one line that fixes it. */
export interface RefusedQuestion {
  question: WhatYouSellQuestion;
  error: TranslatedText;
}

/** The first question the words mark as refused, in the screen's order. */
export function firstRefused(
  words: Pick<SetupWhatYouSellWords, 'groupError' | 'sizeError'>,
): RefusedQuestion | null {
  if (words.groupError !== null) return { question: 'segment', error: words.groupError };
  if (words.sizeError !== null) return { question: 'size', error: words.sizeError };
  return null;
}

/**
 * Answers each refusal once, the way its platform does. Only a new refusal is answered: a render
 * that changes the words alone — a card chosen after the refusal — moves nothing.
 */
export function useRefusalAnswer(
  refusals: number,
  words: Pick<SetupWhatYouSellWords, 'groupError' | 'sizeError'>,
  answer: (refused: RefusedQuestion) => void,
): void {
  const answered = useRef(refusals);
  const answerFirstRefused = () => {
    const refused = firstRefused(words);
    if (refused !== null) answer(refused);
  };
  const answerNow = useRef(answerFirstRefused);
  useInsertionEffect(() => {
    answerNow.current = answerFirstRefused;
  });
  useEffect(() => {
    if (refusals === answered.current) return;
    answered.current = refusals;
    answerNow.current();
  }, [refusals]);
}

/** Each kind of business's picture on its card: a home, a business's building, and the two together. */
export const SEGMENT_GLYPH: Readonly<Record<TenantSegment, ShellGlyphName>> = {
  residential: 'house',
  ci: 'building',
  both: 'layers',
};
