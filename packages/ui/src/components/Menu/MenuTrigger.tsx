import type { TranslatedText } from '@heliogrid/contracts';
import type { KeyboardEvent, MouseEvent, ReactElement, RefObject } from 'react';
import { cloneElement, useLayoutEffect } from 'react';
import { OverflowGlyph } from './MenuGlyphs';

/** What the wrapper hands a caller-supplied trigger. Its own handlers still run first. */
type TriggerElement = ReactElement<{
  disabled?: boolean;
  onClick?: (event: MouseEvent) => void;
}>;

interface MenuTriggerProps {
  disabled: boolean;
  /** The menu's accessible name — also the default trigger's `aria-label`. */
  label: TranslatedText;
  onOpen: () => void;
  onToggle: () => void;
  open: boolean;
  trigger?: ReactElement;
  /** The default trigger's look: bare, or on the control fill (`MenuProps['triggerLook']`). */
  look: 'plain' | 'surface';
  wrapRef: RefObject<HTMLSpanElement | null>;
}

/**
 * A caller's trigger takes only the props of its own contract, so what makes it a menu's button — that
 * it opens a menu, whether it is open, and the down arrow — is set on the control it draws.
 */
function useMenuButton(
  wrapRef: RefObject<HTMLSpanElement | null>,
  own: boolean,
  open: boolean,
  onOpen: () => void,
) {
  useLayoutEffect(() => {
    const control = own ? wrapRef.current?.querySelector('button') : null;
    if (control == null) return;
    control.setAttribute('aria-haspopup', 'menu');
    control.setAttribute('aria-expanded', String(open));
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'ArrowDown') return;
      event.preventDefault();
      onOpen();
    };
    control.addEventListener('keydown', onKeyDown);
    return () => control.removeEventListener('keydown', onKeyDown);
  }, [wrapRef, own, open, onOpen]);
}

/**
 * The trigger, wrapped rather than ref-forwarded: a caller's trigger may be any component (Button
 * is a plain function component with no `forwardRef`), so focus restore goes through the wrapper's
 * focusable child instead of a ref on the child itself.
 */
export function MenuTrigger({
  disabled,
  label,
  onOpen,
  onToggle,
  open,
  trigger,
  look,
  wrapRef,
}: MenuTriggerProps) {
  useMenuButton(wrapRef, trigger !== undefined, open, onOpen);
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      onOpen();
    }
  };

  if (trigger !== undefined) {
    const element = trigger as TriggerElement;
    return (
      <span className="hg-menu-trigger" ref={wrapRef}>
        {cloneElement(element, {
          disabled,
          onClick: (event: MouseEvent) => {
            element.props.onClick?.(event);
            onToggle();
          },
        })}
      </span>
    );
  }

  return (
    <span className="hg-menu-trigger" ref={wrapRef}>
      <button
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={label}
        className="hg-menu-overflow"
        data-open={open ? 'true' : 'false'}
        data-look={look}
        disabled={disabled}
        onClick={onToggle}
        onKeyDown={onKeyDown}
        type="button"
      >
        <OverflowGlyph />
      </button>
    </span>
  );
}
