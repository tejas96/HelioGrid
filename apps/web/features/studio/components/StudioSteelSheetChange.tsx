'use client';
import type { SteelRowsScreen } from '@heliogrid/data/react';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import { Button, Switch } from '@heliogrid/ui';
import type { ChangeActs } from './StudioSteelCard';

/**
 * The two acts of the card over steel that stands (`T-M05-005`, `M18`): *Keep the 2 rows I changed*
 * (none when no row was changed by hand) — on, the new steel keeps each row's own changes; off, the
 * yes takes them back — and *No steel*, which one Undo brings back. *No steel* stands beside the yes;
 * the switch in the foot on a laptop and over it on a phone. `null` while the card offers the first
 * steel, or for a reader who may not change it.
 */
export function steelChangeActs({
  hand,
  words,
  editable,
}: {
  hand: Pick<SteelRowsScreen, 'change' | 'moves'>;
  words: StudioCanvasWords;
  editable: boolean;
}): ChangeActs | null {
  const { change, moves } = hand;
  if (change === null || !editable) return null;
  const own = words.steel.rows.list;
  return {
    keep:
      change.changed === 0 ? null : (
        <span className="hg-steel-hand-keep">
          <Switch
            checked={change.keep}
            label={own.keepOwn(change.changed)}
            onChange={moves.keepOwn}
          />
        </span>
      ),
    drop: (
      <Button variant="ghost" size="md" onClick={moves.noSteel}>
        {own.noSteel}
      </Button>
    ),
  };
}
