'use client';
import type { SteelRowsScreen } from '@heliogrid/data/react';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import { Button, Switch } from '@heliogrid/ui';

/**
 * The card opened on steel that stands (`T-M05-005`, `M18`, §14 row 127): *Keep the 2 rows I changed*
 * — on, the new steel keeps each row's own changes; off, the yes takes them back — and *No steel*,
 * which one Undo brings back; both stand in the card's foot, beside its yes. `null` while the card
 * offers the first steel.
 */
export function StudioSteelSheetChange({
  hand,
  words,
  editable,
}: {
  hand: Pick<SteelRowsScreen, 'change' | 'moves'>;
  words: StudioCanvasWords;
  editable: boolean;
}) {
  const { change, moves } = hand;
  if (change === null || !editable) return null;
  const own = words.steel.rows.list;
  return (
    <>
      {change.changed === 0 ? null : (
        <span className="hg-steel-hand-keep">
          <Switch
            checked={change.keep}
            label={own.keepOwn(change.changed)}
            onChange={moves.keepOwn}
          />
        </span>
      )}
      <Button variant="ghost" size="md" onClick={moves.noSteel}>
        {own.noSteel}
      </Button>
    </>
  );
}
