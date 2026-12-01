import { describe, expect, it } from 'vitest';
import { goesByItself, type MessageTone, worstMessage } from '../../src/shell/message';

const say = (tone: MessageTone, line: string) => ({ tone, line });
const ask = (tone: MessageTone, line: string, asks = false) => ({ tone, line, asks });

describe('worstMessage', () => {
  it('shows the worst message when several are there', () => {
    const shown = worstMessage([
      say('info', 'moved'),
      say('error', 'cross'),
      say('warning', 'old'),
    ]);
    expect(shown?.line).toBe('cross');
  });

  it('keeps the first of two as bad', () => {
    expect(worstMessage([say('warning', 'first'), say('warning', 'second')])?.line).toBe('first');
  });

  it.each([
    ['a question before an info line', [ask('info', 'lined'), ask('info', 'kind', true)], 'kind'],
    [
      'a warning before a question',
      [ask('info', 'kind', true), ask('warning', 'closed')],
      'closed',
    ],
    [
      'an error before a warning that asks',
      [ask('warning', 'old', true), ask('error', 'cross')],
      'cross',
    ],
    ['the first of two questions', [ask('info', 'a', true), ask('info', 'b', true)], 'a'],
  ])('one note at a time, in order: %s', (_, messages, shown) => {
    expect(worstMessage(messages)?.line).toBe(shown);
  });

  it('shows nothing when there is nothing to say', () => {
    expect(worstMessage([])).toBeNull();
  });
});

describe('goesByItself', () => {
  it('lets only information that asks nothing go by itself', () => {
    expect(goesByItself('info', false)).toBe(true);
    expect(goesByItself('info', true)).toBe(false);
    expect(goesByItself('warning', false)).toBe(false);
    expect(goesByItself('error', false)).toBe(false);
  });

  it.each([
    ['info', true, true, true],
    ['info', true, false, false],
    ['warning', true, true, false],
    ['error', false, true, false],
  ] as const)(
    '%s that asks (%s), its act also elsewhere (%s): goes by itself %s',
    (tone, asks, elsewhere, goes) => {
      expect(goesByItself(tone, asks, elsewhere)).toBe(goes);
    },
  );
});
