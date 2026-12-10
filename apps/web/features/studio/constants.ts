import { ROOF_TINTS, theme } from '@heliogrid/theme';
import type { CSSProperties } from 'react';

/**
 * The room from which Site details stands in two columns: the page's own width once the desktop
 * shell's sidebar takes its share. Below it, the phone's one column.
 */
export const SITE_DETAILS_WIDE_FROM = theme.layout['bp-desktop'] - theme.layout['sidebar-w'];

/** A roof's own glow, by its place in the roofs, as the map and the Roofs list both draw it. */
export function roofTintStyle(roof: number): CSSProperties {
  const token = ROOF_TINTS[roof % ROOF_TINTS.length];
  return { '--hg-roof-tint': `var(--${token})` } as CSSProperties;
}
