'use client';
import type { TranslatedText } from '@heliogrid/contracts';
import type { PictureChoice } from '@heliogrid/domain';
import { Pressable, ShellGlyph } from '@heliogrid/ui';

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

/** One picture in the Picture panel, picked by a tap. */
export function StudioPickerRow({
  option,
  checked,
  onPress,
}: {
  option: PictureOption;
  checked: boolean;
  onPress: () => void;
}) {
  return (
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
}
