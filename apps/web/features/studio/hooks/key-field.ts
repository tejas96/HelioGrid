import type { KeyField } from '@heliogrid/data/react';

/** The focused control as the studio's keys read it (`typesText`, `enterSetsLength`). */
export function keyFieldOf(target: EventTarget | null): KeyField | null {
  if (!(target instanceof HTMLElement)) return null;
  const type = target instanceof HTMLInputElement ? target.type : null;
  return { tag: target.tagName, type, editable: target.isContentEditable };
}
