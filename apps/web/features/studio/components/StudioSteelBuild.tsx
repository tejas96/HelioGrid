'use client';
import type { SteelBuildView, SteelViewMoves } from '@heliogrid/data/react';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import { IconButton, ShellGlyph, useFormat } from '@heliogrid/ui';
import type { Ref } from 'react';

/** The step's own lines: what to do, the days the blocks cure, each torque, the coat the blocks cut. */
function useBuildLines(build: SteelBuildView, words: StudioCanvasWords): string[] {
  const format = useFormat();
  const own = words.steel.views.build;
  const lines: string[] = [];
  if (build.step === 'blocks') {
    if (build.cureDays !== null) lines.push(own.cure(build.cureDays));
  } else {
    lines.push(own.does(build.step));
  }
  for (const one of build.tightens) {
    const nm = one.nm === null ? null : format.withUnit(one.nm, 'Nm');
    lines.push(own.tighten(one.joint, one.bolt, nm));
  }
  if (build.coatCuts !== null) lines.push(own.coat(build.coatCuts));
  return lines;
}

/**
 * How it is built (`T-M05-005`, `P06`): the order of work as steps on the 3D, each lighting its own
 * parts in the studio blue over the steps done. It says what a person does, the days the blocks cure,
 * and the torque of each bolt it tightens from the pack's table. Play steps through by itself; × leaves.
 */
export function StudioSteelBuild({
  build,
  moves,
  words,
  onBack,
  footRef,
}: {
  build: SteelBuildView;
  moves: SteelViewMoves;
  words: StudioCanvasWords;
  onBack: () => void;
  footRef: Ref<HTMLElement> | null;
}) {
  const format = useFormat();
  const own = words.steel.views.build;
  const lines = useBuildLines(build, words);
  const { playing } = build;
  const last = build.at >= build.of - 1;
  const title = own.step(build.step);
  const counted =
    build.step === 'panels'
      ? own.panels(build.count)
      : build.size === null
        ? format.number(build.count)
        : `${format.number(build.count)}  ${build.size}`;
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
            <span className="hg-panels-title">{title}</span>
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
        <span className="hg-steel-build-counts">
          <span className="hg-steel-build-count">
            <ShellGlyph name="steps" size="sm" tone="current" />
            {counted}
          </span>
          {build.tightens.map((one) => (
            <span key={`${one.joint}|${one.bolt}`} className="hg-steel-build-count">
              <ShellGlyph name="wrench" size="sm" tone="current" />
              {own.bolts(one.n, one.bolt)}
            </span>
          ))}
        </span>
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
