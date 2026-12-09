'use client';
import type { TranslatedText } from '@heliogrid/contracts';
import type { PictureChoice } from '@heliogrid/domain';
import { Button, Pressable, ShellGlyph } from '@heliogrid/ui';

/** A row of the panel: a picture the design keeps, or Google's straight-down picture (part g). */
export type PanelChoice = PictureChoice | 'straight_down';

/** One picture to pick: its mark, its name, its line, and why it cannot be picked yet. */
export interface PictureOption {
  readonly choice: PanelChoice;
  readonly glyph: 'image' | 'camera' | 'grid';
  readonly title: TranslatedText;
  readonly line: TranslatedText;
  readonly off: TranslatedText | null;
}

/** A row's one act, under its words: Line up on the straight-down picture, Remove on yours. */
export interface PickerRowAct {
  readonly label: TranslatedText;
  readonly glyph: 'move' | 'trash';
  readonly onPress: () => void;
}

/**
 * One picture in the Picture panel, picked by a tap. A row with an act — the straight-down picture
 * picked carries Line up, your picture laid carries Remove — holds it in its card, under its words:
 * a button beside the radio, never inside it.
 */
export function StudioPickerRow({
  option,
  checked,
  onPress,
  act = null,
}: {
  option: PictureOption;
  checked: boolean;
  onPress: () => void;
  /** The act in the card; `null` where the row carries none. */
  act?: PickerRowAct | null;
}) {
  const row = (
    <Pressable
      className="hg-studio-picker-row"
      accessibilityRole="radio"
      accessibilityState={{ checked, disabled: option.off !== null }}
      disabled={option.off !== null}
      onPress={onPress}
    >
      <ShellGlyph name={option.glyph} size="md" />
      <span className="hg-studio-picker-words">
        <span className="hg-studio-picker-title">{option.title}</span>
        <span className="hg-studio-picker-line">{option.off ?? option.line}</span>
      </span>
      {/* The picture in force carries the tick, as the studio's other choice rows do. */}
      <span className="hg-studio-picker-tick" aria-hidden>
        {checked ? <ShellGlyph name="check" size="sm" /> : null}
      </span>
    </Pressable>
  );
  if (act === null) return row;
  return (
    <div className="hg-studio-picker-card" data-checked={checked}>
      {row}
      <div className="hg-studio-picker-card-act">
        <Button
          variant="secondary"
          size="sm"
          icon={<ShellGlyph name={act.glyph} size="sm" tone="current" />}
          onClick={act.onPress}
        >
          {act.label}
        </Button>
      </div>
    </div>
  );
}
