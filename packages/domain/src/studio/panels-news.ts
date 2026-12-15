import type { StudioDocument } from './document';
import type { PanelFacts, PanelKind } from './panels';
import { panelsOf } from './panels-edit';

/**
 * A panel of the design beside what the catalog says of it now (`T-M05-004`, G16): a design never changes
 * by itself when the catalog does, so the difference is told, and one yes takes the newer numbers over.
 */

/** A panel as the catalog has it now. */
export type PanelNow = Pick<PanelKind, 'marks' | 'spec'>;

const FACTS = [
  'watt',
  'lengthMm',
  'widthMm',
  'technology',
  'weightKg',
  'vocV',
  'vmpV',
  'iscA',
  'impA',
  'tempCoeffVocPct',
  'tempCoeffPmaxPct',
  'bifacialityPct',
  'warrantyYears',
  'clampFromMm',
  'clampToMm',
  'clampShortSide',
  'holeSpacingMm',
] as const satisfies readonly (keyof PanelFacts)[];

/** The design's copy with the catalog's numbers, what a person filled in here kept. */
function kindNow(kind: PanelKind, now: PanelNow): PanelKind {
  const filled = new Set<string>(kind.filledIn);
  const kept = Object.fromEntries(
    FACTS.filter((fact) => filled.has(fact)).map((fact) => [fact, kind.spec[fact]]),
  );
  return { ...kind, marks: now.marks, spec: { ...now.spec, ...kept } };
}

/** The catalog has other numbers for this panel than the design's copy. */
export function kindIsOld(kind: PanelKind, now: PanelNow): boolean {
  const next = kindNow(kind, now);
  const marks = (some: readonly string[]) => [...some].sort().join();
  return (
    marks(next.marks) !== marks(kind.marks) ||
    FACTS.some((fact) => (next.spec[fact] ?? null) !== (kind.spec[fact] ?? null))
  );
}

/** The design with the catalog's numbers for some of its panels, by their id in the design. */
export function kindsRenewed(
  document: StudioDocument,
  now: ReadonlyMap<string, PanelNow>,
): StudioDocument {
  const panels = panelsOf(document);
  const kinds = panels.kinds.map((kind) => {
    const next = now.get(kind.id);
    return next === undefined ? kind : kindNow(kind, next);
  });
  return { ...document, panels: { ...panels, kinds } };
}
