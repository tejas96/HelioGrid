'use client';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import { Button, ShellGlyph } from '@heliogrid/ui';
import type { ReactNode } from 'react';

/**
 * The foot of a sheet that changes the steel (`T-M05-005`, §13): *Undo* first, what the change did
 * beside it, and a blue *Done* under the thumb. No ×: each change stands at once, Undo takes it back.
 */
export function StudioSteelPartFoot({
  canUndo,
  words,
  said,
  onUndo,
  onDone,
}: {
  canUndo: boolean;
  words: Pick<StudioCanvasWords, 'undo'> & {
    readonly steel: Pick<StudioCanvasWords['steel'], 'done'>;
  };
  /** What the change did, beside Undo: "+49 kg of steel"; `null` with nothing to say. */
  said: ReactNode;
  onUndo: () => void;
  onDone: () => void;
}) {
  return (
    <div className="hg-panels-foot">
      <Button
        variant="ghost"
        size="md"
        disabled={!canUndo}
        onClick={onUndo}
        icon={<ShellGlyph name="undo" size="md" tone="current" />}
      >
        {words.undo}
      </Button>
      {said}
      <span className="hg-panels-acts">
        <Button variant="primary" size="md" onClick={onDone}>
          {words.steel.done}
        </Button>
      </span>
    </div>
  );
}
