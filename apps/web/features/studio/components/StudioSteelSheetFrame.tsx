'use client';
import type { TranslatedText } from '@heliogrid/contracts';
import type { SteadyStudio, SteelScopeView } from '@heliogrid/data/react';
import type { PartScope } from '@heliogrid/domain';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import { Button, IconButton, Pressable, ShellGlyph } from '@heliogrid/ui';
import type { ReactNode, Ref } from 'react';
import { StudioSteelPartScope } from './StudioSteelPartScope';

export type SheetStudio = Pick<
  SteadyStudio,
  'steel' | 'canUndo' | 'moves' | 'units' | 'numberEntry' | 'editing'
>;

/** A choice among a few, as a chip that holds its own value; a whole finger tall. */
export function SheetChoice({
  on,
  label,
  children,
  disabled = false,
  onPress,
}: {
  on: boolean;
  label?: TranslatedText;
  children: ReactNode;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      className="hg-steel-size"
      accessibilityRole="radio"
      accessibilityState={{ checked: on, disabled }}
      disabled={disabled}
      {...(label === undefined ? {} : { accessibilityLabel: label })}
      onPress={onPress}
    >
      {children}
    </Pressable>
  );
}

/**
 * A sheet that changes the steel by hand (`T-M05-005`, §13, `M09`, `M11`, `M12`, `E03`, `E12`): its
 * title, its body that scrolls inside, the switch pinned above *Undo* and a blue *Done*. It has no ×:
 * each change stands at once, *Undo* takes it back, *Done* closes. `part` names the switch's first
 * choice: this joint, this foot.
 */
export function StudioSteelSheetFrame({
  name,
  title,
  sub,
  scope,
  part,
  said,
  back,
  extra,
  studio,
  words,
  footRef,
  children,
}: {
  name: string;
  title: TranslatedText;
  sub?: string | null;
  scope: SteelScopeView | null;
  /** The switch's first choice, where it has one. */
  part?: TranslatedText;
  /** A short line beside *Undo*: what the change makes on the whole roof. */
  said?: string | null;
  /** The way back to the sheet this one opened from, by its chevron. */
  back?: { readonly label: TranslatedText; readonly onPress: () => void };
  /** A quiet act beside *Done*, as *Level*. */
  extra?: ReactNode;
  studio: SheetStudio;
  words: StudioCanvasWords;
  footRef: Ref<HTMLElement> | null;
  children: ReactNode;
}) {
  const { hand } = words.steel;
  const { moves } = studio.steel.hand;
  const scopeWords = {
    ...hand,
    scope: (one: PartScope, rows: number, keep: number): TranslatedText =>
      one === 'part' && part !== undefined ? part : hand.scope(one, rows, keep),
  };
  const editable = studio.editing.kind === 'editor';
  return (
    <section
      ref={footRef}
      className="hg-studio-glass hg-panels-card hg-steel-sheet hg-steel-leg-sheet hg-steel-hand-sheet"
      data-part={`steel-${name}`}
      aria-label={title}
    >
      <div className="hg-panels-page">
        <div className="hg-panels-head">
          {back === undefined ? null : (
            <IconButton label={back.label} variant="ghost" onClick={back.onPress}>
              <ShellGlyph name="chevron-left" size="md" />
            </IconButton>
          )}
          <span className="hg-panels-names">
            <span className="hg-panels-title">{title}</span>
            {sub == null ? null : <span className="hg-steel-hand-sub">{sub}</span>}
          </span>
        </div>
        <div className="hg-steel-leg-body">{children}</div>
        {scope === null || !editable ? null : (
          <StudioSteelPartScope
            scopes={scope.scopes}
            scope={scope.on}
            rows={scope.rows}
            keep={scope.keep}
            words={scopeWords}
            onScope={moves.scope}
          />
        )}
        <div className="hg-panels-foot">
          {editable ? (
            <Button
              variant="ghost"
              size="md"
              disabled={!studio.canUndo}
              onClick={studio.moves.undo}
              icon={<ShellGlyph name="undo" size="md" tone="current" />}
            >
              {words.undo}
            </Button>
          ) : null}
          {said == null ? null : <span className="hg-steel-hand-said">{said}</span>}
          <span className="hg-panels-acts">
            {extra}
            <Button variant="primary" size="md" onClick={studio.steel.moves.close}>
              {words.steel.done}
            </Button>
          </span>
        </div>
      </div>
    </section>
  );
}
