'use client';
import type { EngineerScreen } from '@heliogrid/data/react';
import {
  CARD_FRAMES,
  type EngineerFrame,
  type MeasurementSystem,
  OWN_LIMIT_KEYS,
  OWN_SIZES_SOURCE,
  type OwnLimitKey,
} from '@heliogrid/domain';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import { IconButton, type MarketFormat, ShellGlyph, useFormat } from '@heliogrid/ui';
import type { Ref } from 'react';
import {
  EngineerGroup,
  EngineerLine,
  EngineerNotes,
  EngineerPlace,
} from './StudioSteelEngineerLines';

/**
 * More → *For the engineer* (`T-M05-005`, `E25`): the list to check, in groups, each line a fact and
 * where it comes from. It says nothing is safe or enough; who signs, and the papers, are the Result
 * step's, so this view only shows the list, with the disclaimer at its foot.
 */

const KMH_PER_MS = 3.6;

/** A limit's figure in the reader's format; `null` where the frame's source names none. */
function limitFigure(
  frame: EngineerFrame,
  key: OwnLimitKey,
  words: StudioCanvasWords,
  format: MarketFormat,
  units: MeasurementSystem,
): string | null {
  const { limits } = frame;
  switch (key) {
    case 'edgeStrip':
      return limits.edgeStrip === true ? words.steel.follow.frames.strip(true) : null;
    case 'ground':
      return limits.ground ?? null;
    case 'windMs':
      return limits.windMs === null
        ? null
        : format.withUnit(Math.round(limits.windMs * KMH_PER_MS), 'km/h');
    case 'tiltDeg':
      return limits.tiltDeg === undefined ? null : format.roofSlope(limits.tiltDeg, units);
    default: {
      const value = limits[key];
      return value === undefined ? null : format.roofLength(value, units, false);
    }
  }
}

/** The name of a frame of the design: the company's, else its kind's. */
function nameOf(frame: EngineerFrame, words: StudioCanvasWords): string {
  const ready = CARD_FRAMES.find((kind) => kind === frame.ready);
  return frame.name ?? (ready === undefined ? frame.ready : words.steel.frame(ready));
}

export function StudioSteelEngineer({
  engineer,
  words,
  units,
  footRef,
}: {
  engineer: EngineerScreen;
  words: StudioCanvasWords;
  units: MeasurementSystem;
  footRef: Ref<HTMLElement> | null;
}) {
  const format = useFormat();
  const said = words.steel.follow.engineer;
  const { list, weight } = engineer;
  const limitsOf = (frame: EngineerFrame) =>
    OWN_LIMIT_KEYS.flatMap((key) => {
      const value = limitFigure(frame, key, words, format, units);
      return value === null ? [] : [{ name: words.steel.follow.frames.limit(key), value }];
    });
  const starts = list.starts.length + (list.torqueNm === null ? 0 : 1);
  return (
    <section
      ref={footRef}
      className="hg-studio-glass hg-panels-card hg-steel-sheet hg-steel-engineer"
      data-part="steel-engineer"
      aria-label={said.title}
    >
      <div className="hg-panels-page">
        <div className="hg-panels-head">
          <span className="hg-panels-names">
            <span className="hg-panels-title">{said.title}</span>
            <span className="hg-panels-line">{said.said}</span>
          </span>
          <IconButton label={words.closeCard} variant="ghost" onClick={engineer.close}>
            <ShellGlyph name="close" size="md" />
          </IconButton>
        </div>
        <div className="hg-steel-engineer-body">
          <EngineerGroup head={said.group.frames}>
            {list.frames.map((frame) => (
              <EngineerLine
                key={frame.id}
                glyph="layers"
                fact={said.frame(nameOf(frame, words), frame.rows)}
                more={said.limits(limitsOf(frame))}
                from={said.frameFrom(
                  frame.limits.source === OWN_SIZES_SOURCE ? null : frame.limits.source,
                )}
                tag={frame.own === null ? null : said.company}
              />
            ))}
          </EngineerGroup>
          {starts === 0 ? null : (
            <EngineerGroup head={said.group.starts}>
              <EngineerLine
                glyph="info"
                fact={said.starts(starts)}
                more={said.startsNamed(list.starts, list.torqueNm)}
                from={said.startsFrom}
              />
            </EngineerGroup>
          )}
          <EngineerNotes notes={list.notes} words={words} units={units} />
          <EngineerPlace engineer={engineer} words={words} />
          {weight === null ? null : (
            <EngineerGroup head={said.group.weight}>
              <EngineerLine
                glyph="scales"
                fact={said.foot(format.withUnit(Math.round(weight.footKg), 'kg'))}
                from={said.footFrom(weight.feet)}
              />
              <EngineerLine
                glyph="scales"
                fact={said.load(format.withUnit(Math.round(weight.kgM2), 'kg/m²'))}
                from={said.loadFrom}
                more={weight.panelKg ? null : said.panelKg}
              />
            </EngineerGroup>
          )}
        </div>
        <p className="hg-steel-engineer-foot">{said.disclaimer}</p>
      </div>
    </section>
  );
}
