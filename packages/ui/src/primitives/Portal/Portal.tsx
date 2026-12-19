import type { ReactNode } from 'react';
import type { PortalHostProps } from './Portal.types';

/**
 * No-op on web — createPortal needs no host. Exported so the app root mounts ONE
 * PortalHost on both platforms; the native half is where it earns its keep.
 */
export function PortalHost({ children }: PortalHostProps): ReactNode {
  return children;
}
