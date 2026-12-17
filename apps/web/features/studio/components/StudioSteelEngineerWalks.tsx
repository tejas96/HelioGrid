'use client';
import type { EngineerScreen, WalkCounted } from '@heliogrid/data/react';
import type { MeasurementSystem } from '@heliogrid/domain';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import { useFormat } from '@heliogrid/ui';
import { EngineerGroup, EngineerLine, lookOf } from './StudioSteelEngineerLines';

/**
 * The walkways in the engineer's list (`T-M05-005`, plan §7.6): once for them all, the loads the codes
 * give and what a rail takes, the rule, how often people come, what a lifeline anchor holds and whether
 * a metal walkway is bonded to earth; then each walkway's kilos and the legs that carry it, the fall at
 * each edge with the roof's edge and its wall, and its grating. A person stands there: the app does not
 * check that weight.
 */

/** Walkways laid with a grating: its depth is the pack's, its mesh and slip the maker's. */
const GRATED: ReadonlySet<string> = new Set(['frp', 'aluminium', 'gi']);
/** Walkways of metal: whether they are bonded to earth is asked. */
const METAL: ReadonlySet<string> = new Set(['aluminium', 'gi']);

const madeOf = (walk: WalkCounted) => (typeof walk.made === 'string' ? walk.made : null);

export function EngineerWalks({
  engineer,
  words,
  units,
}: {
  engineer: EngineerScreen;
  words: StudioCanvasWords;
  units: MeasurementSystem;
}) {
  const format = useFormat();
  const said = words.steel.follow.engineer.walks;
  const { walks, walkFacts } = engineer;
  if (walks.length === 0) return null;
  const kg = (value: number) => format.withUnit(Math.round(value), 'kg');
  const length = (metres: number) => format.steelLength(metres, units);
  const look = lookOf(engineer);
  const { rule, anchor, use } = walkFacts;
  const loads = rule?.loads ?? null;
  return (
    <EngineerGroup head={said.group}>
      <EngineerLine
        glyph="scales"
        fact={
          loads === null
            ? said.loadsNone
            : said.loads(
                format.withUnit(loads.areaKnM2, 'kN/m²'),
                format.withUnit(loads.pointKn, 'kN'),
              )
        }
        more={rule?.topRailKg == null ? null : said.rail(kg(rule.topRailKg))}
        from={loads?.source ?? said.rule(null)}
        onLook={look}
      />
      <EngineerLine glyph="walkway" fact={said.rule(rule?.source ?? null)} from={said.person} />
      <EngineerLine glyph="people" fact={said.use(use)} from={said.useFrom} />
      {walks.some((walk) => walk.lifeline) ? (
        <EngineerLine
          glyph="link"
          fact={said.anchor(format.withUnit(anchor.kn, 'kN'))}
          more={said.anchorMore}
          from={anchor.source}
        />
      ) : null}
      {walks.some((walk) => METAL.has(madeOf(walk) ?? '')) ? (
        <EngineerLine glyph="bolt" fact={said.earth} from={said.earthFrom} />
      ) : null}
      {walks.map((walk) => (
        <EngineerWalk key={walk.number} {...{ engineer, walk, said, kg, length }} />
      ))}
    </EngineerGroup>
  );
}

/** One walkway: its kilos and legs, each edge's fall, and its grating. */
function EngineerWalk({
  engineer,
  walk,
  said,
  kg,
  length,
}: {
  engineer: EngineerScreen;
  walk: WalkCounted;
  said: StudioCanvasWords['steel']['follow']['engineer']['walks'];
  kg: (value: number) => string;
  length: (metres: number) => string;
}) {
  const format = useFormat();
  const { number, count, edges } = walk;
  const flyTo = lookOf(engineer, { kind: 'walk', number });
  const made = madeOf(walk);
  return (
    <>
      <EngineerLine
        glyph="walkway"
        fact={said.walk(number, kg(count.kg))}
        more={said.legs(count.legs, count.legKg === null ? null : kg(count.legKg))}
        from={said.person}
        onLook={flyTo}
      />
      {edges.map((edge) => (
        <EngineerLine
          key={edge.side}
          glyph="arrow-down"
          fact={said.edge(edge.side, length(edge.fallM), edge.toGround)}
          from={said.edgeWhere(length(edge.edgeM), edge.wallM > 0 ? length(edge.wallM) : null)}
          onLook={flyTo}
        />
      ))}
      {made !== null && GRATED.has(made) ? (
        <EngineerLine
          glyph="grid"
          fact={said.grating(format.withUnit(engineer.walkFacts.gratingMm, 'mm'))}
          from={said.gratingMore}
          onLook={flyTo}
        />
      ) : null}
    </>
  );
}
