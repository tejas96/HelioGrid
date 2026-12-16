import type { SteelTap } from '@heliogrid/domain';
import type { Translator } from '../runtime';

type T = Translator['t'];

/**
 * Taps on the 3D that mark a thing of a roof's floor (`T-M05-005`): the button on a sheet that starts
 * them, the line at the top that says where to tap, and what the foot says is marked. Never strong,
 * safe, enough or passed.
 */
const START: Readonly<Record<SteelTap, { id: string }>> = {
  screws: /*i18n*/ { id: 'Tap a line of screws' },
  beams: /*i18n*/ { id: 'Tap the beams' },
  ribs: /*i18n*/ { id: 'Tap two ribs' },
  lap: /*i18n*/ { id: 'Tap one lap' },
  rib: /*i18n*/ { id: 'Tap one rib' },
  drains: /*i18n*/ { id: 'Mark the drains' },
  joints: /*i18n*/ { id: 'Mark the slab joints' },
  ends: /*i18n*/ { id: 'Mark where the house ends' },
};

/** The line at the top: the first tap, then the one that pairs with it. */
const HINT: Readonly<Record<SteelTap, { id: string }>> = {
  screws: /*i18n*/ { id: 'Tap one line of screws on the sheet: a purlin runs under it' },
  beams: /*i18n*/ { id: 'Where are the beams below? Tap one beam' },
  ribs: /*i18n*/ { id: 'Tap one rib or seam' },
  lap: /*i18n*/ { id: 'Tap one lap, where two sheets overlap' },
  rib: /*i18n*/ { id: 'Tap one rib or seam' },
  drains: /*i18n*/ { id: 'Tap each drain on the roof' },
  joints: /*i18n*/ { id: 'Tap where a slab joint starts' },
  ends: /*i18n*/ { id: 'Tap where the line the house below ends starts' },
};
const HINT_NEXT = {
  beams: /*i18n*/ { id: 'Now tap the beam beside it' },
  ribs: /*i18n*/ { id: 'Now tap the rib or seam beside it' },
  line: /*i18n*/ { id: 'Now tap where it ends' },
} as const;

const SAID = {
  marked: /*i18n*/ {
    id: '{count, plural, =0 {Nothing marked yet} one {# marked} other {# marked}}',
  },
  tapped: /*i18n*/ { id: 'Tapped on the roof' },
  notTapped: /*i18n*/ { id: 'Not tapped yet' },
} as const;

/** The words of the taps on the 3D, a group of the Structure step's words. */
export function studioSteelTapsWords(t: T) {
  return {
    start: (tap: SteelTap) => t(START[tap]),
    /** Where to tap now; `second` once the next tap pairs with the last (`SteelTapView.second`). */
    hint: (tap: SteelTap, second: boolean) => {
      if (!second) return t(HINT[tap]);
      if (tap === 'beams') return t(HINT_NEXT.beams);
      return tap === 'ribs' ? t(HINT_NEXT.ribs) : t(HINT_NEXT.line);
    },
    marked: (count: number) => t(SAID.marked, { count }),
    /** Whether a fact a tap sets is set: a line of screws, a lap, a rib. */
    tapped: (yes: boolean) => t(yes ? SAID.tapped : SAID.notTapped),
  };
}
