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

/**
 * One picture in the Picture panel, picked by a tap. The straight-down picture, picked, carries
 * Line up in its card, under its words: a button beside the radio, never inside it.
 */
export function StudioPickerRow({
  option,
  checked,
  onPress,
  lineUp = null,
}: {
  option: PictureOption;
  checked: boolean;
  onPress: () => void;
  /** Line up in the card; `null` where the row carries none. */
  lineUp?: { readonly label: TranslatedText; readonly onPress: () => void } | null;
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
    </Pressable>
  );
  if (lineUp === null) return row;
  return (
    <div className="hg-studio-picker-card" data-checked={checked}>
      {row}
      <div className="hg-studio-picker-card-act">
        <Button
          variant="secondary"
          size="sm"
          icon={<ShellGlyph name="move" size="sm" tone="current" />}
          onClick={lineUp.onPress}
        >
          {lineUp.label}
        </Button>
      </div>
    </div>
  );
}
