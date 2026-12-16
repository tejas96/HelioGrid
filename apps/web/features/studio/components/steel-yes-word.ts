import type { SteelYes } from '@heliogrid/data/react';
import type { StudioCanvasWords } from '@heliogrid/i18n';

/** The yes's words (`T-M05-005`, §13): one frame's own, both, the other roof's, or turning the panels first. */
export function yesWord(yes: SteelYes | null, words: StudioCanvasWords) {
  const said = words.steel.roofs;
  if (yes === null) return words.steel.use;
  if (yes.kind === 'all') return said.yesAll(yes.lines);
  if (yes.kind === 'for') return said.yesFor(yes.material);
  if (yes.kind === 'turn') return said.turn;
  return said.yesWith(yes.ready) ?? words.steel.use;
}
