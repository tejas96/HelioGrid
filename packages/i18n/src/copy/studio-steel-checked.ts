import type { TranslatedText } from '@heliogrid/contracts';
import { STEEL_CLASH_SAID, type SteelFault } from '@heliogrid/domain';
import type { Translator } from '../runtime';
import { FEET_THING } from './studio-steel-kits';
import { SAID_LINE, SAID_ROWS } from './studio-steel-said';

type T = Translator['t'];

/**
 * The checker's marks in the engineer's list (`T-M05-005`, `E25`, plan §7.5): each place by its row
 * (and leg), what is there, and what the rule asks — "Row 6: 4.10 m between two legs", "past 3.00 m the
 * rule asks for a sag rod". It marks what to look at; it never says a frame holds.
 */

const HEAD = {
  group: /*i18n*/ { id: 'Marked on the steel' },
  row: /*i18n*/ { id: 'Row {number}' },
  leg: /*i18n*/ { id: 'Row {row}, leg {leg}' },
} as const;

const FACT = {
  foot: /*i18n*/ { id: 'its foot stands on {thing}' },
  overOpening: /*i18n*/ { id: 'a bar stands over a skylight or a hatch' },
  lid: /*i18n*/ { id: 'a bar {m} over the floor, under a hatch’s lid as it opens' },
  span: /*i18n*/ { id: '{m} between two legs' },
  endHang: /*i18n*/ { id: 'its end hangs {m} past the last leg' },
  noLine: /*i18n*/ { id: '{m} of panels with no legs under them' },
  rafterSpan: /*i18n*/ { id: '{m} between two legs along a rafter' },
  headRoom: /*i18n*/ { id: '{m} free under the lowest steel' },
  legShort: /*i18n*/ { id: 'a leg {m} long' },
  pieceLong: /*i18n*/ { id: 'a piece {m} long' },
  hold: /*i18n*/ { id: 'held in a way this roof does not allow' },
  anchorDeep: /*i18n*/ { id: 'its feet’s anchors reach {m} into the slab' },
  anchorEdge: /*i18n*/ { id: 'an anchor stands {m} from the slab’s edge' },
} as const;

const RULE = {
  foot: /*i18n*/ { id: 'No foot on a thing, an edge, a joint or a drain' },
  railSupports: /*i18n*/ { id: 'A rail stands on two supports at least' },
  overOpening: /*i18n*/ { id: 'No bar over a skylight or a hatch' },
  lid: /*i18n*/ { id: 'A hatch’s lid swings up clear of the steel' },
  sagRod: /*i18n*/ { id: 'past {sag} the rule asks for a sag rod' },
  most: /*i18n*/ { id: 'past {most}, the most the frame’s rule allows' },
  noLine: /*i18n*/ { id: 'Every panel stands over a line of legs' },
  headRoom: /*i18n*/ { id: 'Less than the free height the rule asks' },
  legShort: /*i18n*/ { id: 'Shorter than a block or a plate takes' },
  pieceBar: /*i18n*/ {
    id: 'Longer than a {most} bar: bought at its own length, or an engineer joins it',
  },
  pieceCarry: /*i18n*/ { id: 'Longer than people carry up, {most}' },
  hold: /*i18n*/ { id: 'The roof’s table does not take this hold' },
  anchorDeep: /*i18n*/ { id: 'An anchor reaches at most {most} into this slab' },
  anchorEdge: /*i18n*/ { id: 'An anchor keeps at least {most} from the slab’s edge' },
} as const;

/** A mark's figures already in the reader's format: `m`, `most`, and the rule's `sag` length. */
export type CheckedFigures = Readonly<Record<'m' | 'most' | 'sag', string>>;

type RowFault = Exclude<SteelFault, { readonly walk: unknown }>;

/** What is at the place. */
function factOf(t: T, fault: RowFault, f: CheckedFigures): TranslatedText {
  switch (fault.kind) {
    case 'foot':
      return t(FACT.foot, { thing: t(FEET_THING[STEEL_CLASH_SAID[fault.why]]) });
    case 'rail_supports':
      return t(SAID_LINE.fewSupports, { n: fault.n });
    case 'over_opening':
      return t(FACT.overOpening);
    case 'lid':
      return t(FACT.lid, { m: f.m });
    case 'span':
      return t(FACT.span, { m: f.m });
    case 'end_hang':
      return t(FACT.endHang, { m: f.m });
    case 'no_line':
      return t(FACT.noLine, { m: f.m });
    case 'rafter_span':
      return t(FACT.rafterSpan, { m: f.m });
    case 'head_room':
      return t(FACT.headRoom, { m: f.m });
    case 'leg_short':
      return t(FACT.legShort, { m: f.m });
    case 'piece_long':
      return t(FACT.pieceLong, { m: f.m });
    case 'anchor_deep':
      return t(FACT.anchorDeep, { m: f.m });
    case 'anchor_edge':
      return t(FACT.anchorEdge, { m: f.m });
    default:
      return t(FACT.hold);
  }
}

/** What the rule asks there. */
function ruleOf(t: T, fault: RowFault, f: CheckedFigures, past: boolean): TranslatedText {
  switch (fault.kind) {
    case 'foot':
      return t(RULE.foot);
    case 'rail_supports':
      return t(RULE.railSupports);
    case 'over_opening':
      return t(RULE.overOpening);
    case 'lid':
      return t(RULE.lid);
    case 'span':
      return past ? t(RULE.sagRod, { sag: f.sag }) : t(RULE.most, { most: f.most });
    case 'end_hang':
    case 'rafter_span':
      return t(RULE.most, { most: f.most });
    case 'no_line':
      return t(RULE.noLine);
    case 'head_room':
      return t(RULE.headRoom);
    case 'leg_short':
      return t(RULE.legShort);
    case 'piece_long':
      return t(fault.why === 'bar' ? RULE.pieceBar : RULE.pieceCarry, { most: f.most });
    case 'anchor_deep':
      return t(RULE.anchorDeep, { most: f.most });
    case 'anchor_edge':
      return t(RULE.anchorEdge, { most: f.most });
    default:
      return t(RULE.hold);
  }
}

export function studioSteelCheckedWords(t: T) {
  return {
    group: t(HEAD.group),
    /**
     * A mark's line and what the rule asks: "Row 6: 4.10 m between two legs" / "past 3.00 m the rule
     * asks for a sag rod". `leg` from 1 where the mark names one; `past` where a span is past the sag rod's.
     */
    fault: (
      fault: RowFault,
      at: { readonly row: number; readonly leg: number | null },
      figures: CheckedFigures,
      past: boolean,
    ): readonly [TranslatedText, TranslatedText] => [
      t(SAID_ROWS.at, {
        rows:
          at.leg === null
            ? t(HEAD.row, { number: at.row })
            : t(HEAD.leg, { row: at.row, leg: at.leg }),
        line: factOf(t, fault, figures),
      }),
      ruleOf(t, fault, figures, past),
    ],
  };
}
