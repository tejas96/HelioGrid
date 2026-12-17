'use client';
import type { TranslatedText } from '@heliogrid/contracts';
import { IconButton, ShellGlyph } from '@heliogrid/ui';

/**
 * The step's Undo while a part stands in a phone's bar's place (the card, the weather, the line said
 * while there is no steel), dim with nothing to take back. `null` on a laptop, whose tools hold it, and
 * for a reader who may not change the steel.
 */
export interface FootUndo {
  readonly label: TranslatedText;
  readonly can: boolean;
  readonly onPress: () => void;
}

/** The foot's Undo where it stands (`stands`: a phone, and a reader who may change the steel). */
export function footUndoOf(
  studio: { readonly canUndo: boolean; readonly moves: { readonly undo: () => void } },
  label: TranslatedText,
  stands: boolean,
): FootUndo | null {
  return stands ? { label, can: studio.canUndo, onPress: studio.moves.undo } : null;
}

/** Undo as its glyph alone, which names itself; dim while there is nothing to take back. */
export function StudioFootUndo({ undo }: { undo: FootUndo }) {
  return (
    <IconButton
      label={undo.label}
      variant="ghost"
      disabled={!undo.can}
      className="hg-foot-undo"
      onClick={undo.onPress}
    >
      <ShellGlyph name="undo" size="md" />
    </IconButton>
  );
}
