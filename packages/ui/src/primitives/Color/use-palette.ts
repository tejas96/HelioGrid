import { type ThemePalette, theme } from '@heliogrid/theme';
import { useSyncExternalStore } from 'react';

const DARK_QUERY = '(prefers-color-scheme: dark)';

type Scheme = keyof typeof theme.palettes;

/**
 * The scheme on screen: field mode (`data-field-mode="on"` on the page) lays its light palette over
 * dark too, as the stylesheet's tokens do; else the chosen theme, else the device's.
 */
function schemeNow(): Scheme {
  const { fieldMode, theme: chosen } = document.documentElement.dataset;
  if (fieldMode === 'on') return 'field';
  if (chosen === 'dark') return 'dark';
  if (chosen === 'light') return 'light';
  return window.matchMedia(DARK_QUERY).matches ? 'dark' : 'light';
}

function subscribe(onChange: () => void): () => void {
  const media = window.matchMedia(DARK_QUERY);
  const observer = new MutationObserver(onChange);
  media.addEventListener('change', onChange);
  observer.observe(document.documentElement, {
    attributeFilter: ['data-theme', 'data-field-mode'],
  });
  return () => {
    media.removeEventListener('change', onChange);
    observer.disconnect();
  };
}

/** The palette of the scheme on screen, as hex — for a mix or a canvas, never a style. */
export function usePalette(): ThemePalette {
  const scheme = useSyncExternalStore(subscribe, schemeNow, () => 'light' as const);
  return theme.palettes[scheme];
}
