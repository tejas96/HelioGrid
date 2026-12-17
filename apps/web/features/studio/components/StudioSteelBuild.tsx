'use client';
import type { SteelBuildView, SteelViewMoves } from '@heliogrid/data/react';
import type { MeasurementSystem } from '@heliogrid/domain';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import { IconButton, ShellGlyph, useFormat } from '@heliogrid/ui';
import type { Ref } from 'react';
import { countOf } from './StudioSteelParts';

type BuildWords = StudioCanvasWords['steel']['views']['build'];
type Format = ReturnType<typeof useFormat>;

/**
 * What a person does in the step: the blocks' days to cure; purlins by how their sections lie; legs on
 * base plates with their weld, a tube leg's vent and each kind of fixing; else the step's own line.
 */
function doesOf(build: SteelBuildView, own: BuildWords, format: Format): string[] {
  if (build.step === 'blocks') return build.cureDays === null ? [] : [own.cure(build.cureDays)];
  if (build.step === 'purlins' && build.purlins !== null) return [own.purlins(build.purlins)];
  if (build.step !== 'legs' || build.fixings.length === 0) return [own.does(build.step)];
  return [
    ...(build.weld === null ? [] : [own.welded(build.weld)]),
    ...build.vents.map((one) => own.vents(one.legs, format.withUnit(one.mm, 'mm'))),
    ...build.fixings.map((one) => own.legs(one.cast, one.plates)),
  ];
}

/**
 * The step's own lines: what to do, a leg's height on the clamp of its slots, each torque (a bolt
 * through a tube over its crush sleeve), the coat the blocks cut.
 */
function useBuildLines(build: SteelBuildView, words: StudioCanvasWords): string[] {
  const format = useFormat();
  const own = words.steel.views.build;
  const lines = doesOf(build, own, format);
  if (build.slotted) lines.push(own.slotted);
  for (const one of build.tightens) {
    const nm = one.nm === null ? null : format.withUnit(one.nm, 'Nm');
    lines.push(own.tighten(one.joint, one.sleeved ? own.sleeved(one.bolt) : one.bolt, nm));
  }
  if (build.coatCuts !== null) lines.push(own.coat(build.coatCuts));
  return lines;
}

/**
 * The counts of a step: each part it puts up, as Parts counts it — the part the step is named by with
 * its count and size alone, any other by its name too — the panels, and each bolt as it is bought.
 */
function BuildCounts({
  build,
  words,
  units,
}: {
  build: SteelBuildView;
  words: StudioCanvasWords;
  units: MeasurementSystem;
}) {
  const format = useFormat();
  const { parts } = words.steel;
  const own = words.steel.views.build;
  return (
    <span className="hg-steel-build-counts">
      {build.parts.map((line) => (
        <span key={`${line.part}|${line.size ?? ''}`} className="hg-steel-build-count">
          <ShellGlyph name="steps" size="sm" tone="current" />
          <b>{countOf(line, format, parts, units)}</b>
          {line.own ? null : <span>{parts.part(line.part)}</span>}
          {line.size === null ? null : <span className="hg-steel-part-size">{line.size}</span>}
        </span>
      ))}
      {build.panels === null ? null : (
        <span className="hg-steel-build-count">
          <ShellGlyph name="steps" size="sm" tone="current" />
          {own.panels(build.panels)}
        </span>
      )}
      {build.bolts.map((one) => (
        <span key={one.bolt} className="hg-steel-build-count">
          <ShellGlyph name="wrench" size="sm" tone="current" />
          {own.bolts(one.n, one.bolt)}
        </span>
      ))}
      {build.washers.map((one) => (
        <span key={`washer|${one.size}`} className="hg-steel-build-count">
          <ShellGlyph name="nut" size="sm" tone="current" />
          {own.washers(one.n, one.size)}
        </span>
      ))}
      {build.sleeves.map((one) => (
        <span key={`sleeve|${one.size}`} className="hg-steel-build-count">
          <ShellGlyph name="nut" size="sm" tone="current" />
          {own.sleeves(one.n, one.size)}
        </span>
      ))}
    </span>
  );
}

/**
 * How it is built (`T-M05-005`, `P06`): the order of work as steps on the 3D, each lighting its own
 * parts in the studio blue over the steps done, the camera on every table whole. It counts each part as
 * Parts does, says what a person does, the days the blocks cure, and the torque of each bolt it
 * tightens from the pack's table. Play steps through by itself; × leaves.
 */
export function StudioSteelBuild({
  build,
  moves,
  words,
  units,
  onBack,
  footRef,
}: {
  build: SteelBuildView;
  moves: SteelViewMoves;
  words: StudioCanvasWords;
  units: MeasurementSystem;
  onBack: () => void;
  footRef: Ref<HTMLElement> | null;
}) {
  const own = words.steel.views.build;
  const lines = useBuildLines(build, words);
  const { playing } = build;
  const last = build.at >= build.of - 1;
  return (
    <section
      ref={footRef}
      className="hg-studio-glass hg-panels-card hg-steel-sheet hg-steel-build"
      data-part="steel-build"
      aria-label={own.title}
    >
      <div className="hg-panels-page">
        <div className="hg-panels-head">
          <span className="hg-steel-build-head" aria-live="polite">
            <span className="hg-steel-build-of">{own.of(build.at + 1, build.of)}</span>
            <span className="hg-panels-title">{own.step(build.step)}</span>
          </span>
          <IconButton label={words.back} variant="ghost" onClick={onBack}>
            <ShellGlyph name="close" size="md" />
          </IconButton>
        </div>
        <span className="hg-steel-build-steps" aria-hidden="true">
          {Array.from({ length: build.of }, (_, at) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: a step's place is its key
            <span key={at} className="hg-steel-build-step" data-done={at <= build.at} />
          ))}
        </span>
        <BuildCounts build={build} words={words} units={units} />
        {lines.map((line) => (
          <p key={line} className="hg-panels-line">
            {line}
          </p>
        ))}
        <span className="hg-steel-build-acts">
          <IconButton
            label={own.before}
            variant="surface"
            disabled={build.at === 0}
            onClick={() => moves.buildStep(-1)}
          >
            <ShellGlyph name="chevron-left" size="md" />
          </IconButton>
          <IconButton
            label={playing ? own.pause : own.play}
            variant="surface"
            disabled={last && !playing}
            onClick={moves.buildPlay}
          >
            <ShellGlyph name={playing ? 'pause' : 'play'} size="md" />
          </IconButton>
          <IconButton
            label={own.next}
            variant="surface"
            disabled={last}
            onClick={() => moves.buildStep(1)}
          >
            <ShellGlyph name="chevron-right" size="md" />
          </IconButton>
        </span>
      </div>
    </section>
  );
}
