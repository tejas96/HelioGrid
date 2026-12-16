'use client';
import { PART_SCOPES, type PartScope, type SizedPart } from '@heliogrid/domain';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import { SegmentedControl } from '@heliogrid/ui';

/**
 * What a sheet that changes a part changes (`T-M05-005`, §13): *This leg · This row · All 11 rows*,
 * pinned above Undo and Done. It starts on the part tapped and is never remembered; *All* says how many
 * rows keep a size of their own (`M08`).
 */
export function StudioSteelPartScope({
  scopes,
  scope,
  part = 'leg',
  rows,
  keep,
  words,
  onScope,
}: {
  scopes: readonly PartScope[];
  scope: PartScope;
  /** The part *This part* names: "This leg", "This rafter". */
  part?: SizedPart;
  /** The rows *All* changes, and those of them that keep their own. */
  rows: number;
  keep: number;
  words: StudioCanvasWords['steel']['hand'];
  onScope: (scope: PartScope) => void;
}) {
  return (
    <div className="hg-steel-leg-scope">
      <SegmentedControl
        ariaLabel={words.scopeName}
        value={scope}
        options={scopes.map((one) => ({ value: one, label: words.scope(one, rows, keep, part) }))}
        onChange={(value) => {
          const picked = PART_SCOPES.find((one) => one === value);
          if (picked !== undefined) onScope(picked);
        }}
      />
    </div>
  );
}
