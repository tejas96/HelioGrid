import type { ReactNode } from 'react';

/** The layer portals land in. Mount ONE at the app root (above navigation). */
export interface PortalHostProps {
  children?: ReactNode;
  /**
   * The device's bottom inset — the home-indicator band — that a float docked to the bottom edge
   * must clear. The web clears the band in CSS and ignores it.
   */
  bottomInset?: number;
}
