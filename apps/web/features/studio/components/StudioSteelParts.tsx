'use client';
import type { TranslatedText } from '@heliogrid/contracts';
import type { SteelPartLine, SteelPartsView, SteelPrice } from '@heliogrid/data/react';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import { Button, IconButton, ShellGlyph, useFormat } from '@heliogrid/ui';
import type { Ref } from 'react';

type PartsWords = StudioCanvasWords['steel']['parts'];
type Format = ReturnType<typeof useFormat>;

/** How finely each unit is written: a cubic metre of concrete to a hundredth, metres to a tenth. */
const FRACTION: Readonly<Record<NonNullable<SteelPartLine['unit']>, number>> = {
  m: 1,
  'm²': 1,
  'm³': 2,
  L: 1,
};
const PERCENT = 100;

/** A line's count in the reader's format, its unit beside it where it has one. */
function countOf(line: SteelPartLine, format: Format, words: PartsWords): string {
  if (line.count === null) return words.notTyped;
  if (line.unit === null) return format.number(line.count);
  return format.withUnit(line.count, line.unit, { maximumFractionDigits: FRACTION[line.unit] });
}

type WalkPart = Parameters<PartsWords['walkPart']>[0];
/** A walkway's parts in the order a yard reads them; lengths in metres, the rest counted. */
const WALK_PARTS: readonly WalkPart[] = [
  'metres',
  'gratings',
  'stringerBars',
  'brackets',
  'posts',
  'hangers',
  'shortRails',
  'screws',
  'clamps',
  'hookBolts',
  'clips',
  'steps',
  'railM',
  'railPosts',
  'toeM',
  'gates',
  'ladders',
  'stairs',
  'bridges',
  'kg',
];
const WALK_METRES: ReadonlySet<WalkPart> = new Set(['metres', 'railM', 'toeM']);

/** Each walkway's own parts, by its number: only what it has (`T-M05-005`, §7.6). */
function PartsWalks({ walks, words }: { walks: SteelPartsView['walks']; words: PartsWords }) {
  const format = useFormat();
  if (walks.length === 0) return null;
  const figure = (part: WalkPart, value: number) =>
    part === 'kg'
      ? format.withUnit(Math.round(value), 'kg')
      : WALK_METRES.has(part)
        ? format.withUnit(value, 'm', { maximumFractionDigits: 1 })
        : format.number(value);
  return (
    <section className="hg-steel-parts-group" aria-label={words.walks}>
      <h3 className="hg-steel-more-head">{words.walks}</h3>
      {walks.map(({ number, count }) => (
        <ul key={number} className="hg-steel-parts" aria-label={words.walk(number)}>
          <li className="hg-steel-part">
            <b className="hg-steel-part-name">{words.walk(number)}</b>
          </li>
          {WALK_PARTS.filter((part) => count[part] > 0).map((part) => (
            <li key={part} className="hg-steel-part">
              <span className="hg-steel-part-name">{words.walkPart(part)}</span>
              <span className="hg-steel-part-count">{figure(part, count[part])}</span>
            </li>
          ))}
        </ul>
      ))}
    </section>
  );
}

/** One figure: big, with what it is under it. */
function Figure({ value, said }: { value: string; said: string }) {
  return (
    <span className="hg-steel-figure">
      <b>{value}</b>
      <span>{said}</span>
    </span>
  );
}

/** The price of the whole bars, for a reader who may see it; or why it is not here. */
function PriceFigure({
  price,
  words,
  again,
}: {
  price: SteelPrice;
  words: PartsWords;
  again: TranslatedText;
}) {
  const format = useFormat();
  switch (price.kind) {
    case 'priced':
      return (
        <Figure
          value={format.moneyPlain(price.amount)}
          said={words.price(format.withUnit(price.kg, 'kg'), format.moneyPlain(price.ratePerKg))}
        />
      );
    case 'asking':
      return (
        <span className="hg-steel-figure" aria-busy="true">
          <span className="hg-panel-bone" />
          <span className="hg-panel-bone" data-short="true" />
        </span>
      );
    case 'no_rate':
      return (
        <span className="hg-steel-figure" data-quiet="true">
          <ShellGlyph name="rupee" size="md" tone="current" />
          <span className="hg-steel-figure-said">
            <b className="hg-steel-figure-word">{words.addPrice}</b>
            <span>{words.addPriceWhere}</span>
          </span>
        </span>
      );
    case 'offline':
      return (
        <span className="hg-steel-figure" data-quiet="true" role="status">
          <ShellGlyph name="cloud-off" size="md" tone="current" />
          <span>{words.offline}</span>
        </span>
      );
    case 'failed':
      return (
        <span className="hg-steel-figure" data-quiet="true" role="status">
          <span>{words.failed}</span>
          <Button variant="ghost" size="sm" onClick={price.retry}>
            {again}
          </Button>
        </span>
      );
  }
}

/** The figures at the top: kilos, whole bars, what is left over, and the price where it may show. */
function Figures({
  parts,
  words,
  again,
}: {
  parts: SteelPartsView;
  words: PartsWords;
  again: TranslatedText;
}) {
  const format = useFormat();
  const bar = format.withUnit(parts.barM, 'm');
  return (
    <div className="hg-steel-figures" data-priced={parts.price !== null}>
      <Figure value={format.withUnit(Math.round(parts.kg), 'kg')} said={words.inFrames} />
      <Figure value={format.number(parts.bars)} said={words.barsOf(parts.bars, bar)} />
      <Figure
        value={`${format.number(Math.round(parts.leftOver * PERCENT))} %`}
        said={words.leftOver}
      />
      {parts.price === null ? null : (
        <PriceFigure price={parts.price} words={words} again={again} />
      )}
    </div>
  );
}

/**
 * Parts (`T-M05-005`, `P01`, `P03`, `E35`): the kilos, the whole bars to buy and what is left over, every
 * part by its group with its size and count, and the civil quantities the Result step prices. The price
 * stands only for a reader with the right to see it; with no connection every count stays and only the
 * price says so. × closes it.
 */
export function StudioSteelParts({
  parts,
  words,
  onClose,
  footRef,
}: {
  /** `null` while the parts are counted. */
  parts: SteelPartsView | null;
  words: StudioCanvasWords;
  onClose: () => void;
  footRef: Ref<HTMLElement> | null;
}) {
  const format = useFormat();
  const own = words.steel.parts;
  return (
    <section
      ref={footRef}
      className="hg-studio-glass hg-panels-card hg-steel-sheet"
      data-part="steel-parts"
      aria-label={own.title}
    >
      <div className="hg-panels-page">
        <div className="hg-panels-head">
          <span className="hg-panels-names">
            <span className="hg-panels-title">{own.title}</span>
          </span>
          <IconButton label={words.closeCard} variant="ghost" onClick={onClose}>
            <ShellGlyph name="close" size="md" />
          </IconButton>
        </div>
        {parts === null ? (
          <div className="hg-steel-figures" aria-busy="true">
            <span className="hg-panels-line">{own.making}</span>
          </div>
        ) : (
          <>
            <Figures parts={parts} words={own} again={words.steel.retry} />
            {parts.groups.map(({ group, lines }) => (
              <section key={group} className="hg-steel-parts-group" aria-label={own.group(group)}>
                <h3 className="hg-steel-more-head">{own.group(group)}</h3>
                <ul className="hg-steel-parts">
                  {lines.map((line) => (
                    <li key={`${line.part}|${line.size ?? ''}`} className="hg-steel-part">
                      <span className="hg-steel-part-name">
                        {own.part(line.part)}
                        {line.size === null ? null : (
                          <span className="hg-steel-part-size">{line.size}</span>
                        )}
                      </span>
                      <span className="hg-steel-part-count" data-said={line.count === null}>
                        {countOf(line, format, own)}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
            <PartsWalks walks={parts.walks} words={own} />
          </>
        )}
        <p className="hg-panels-line hg-steel-disclaimer">
          {own.disclaimer} {own.result}
        </p>
      </div>
    </section>
  );
}
