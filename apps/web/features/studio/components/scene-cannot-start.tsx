'use client';
import { Component, type ReactNode } from 'react';

/**
 * A device whose graphics chip gives no 3D context (WebGL off or refused) makes the scene throw as
 * it starts: the map's words for a 3D that cannot start show in its place, and the rest of the page
 * stands.
 */
export class SceneCannotStart extends Component<
  { readonly fallback: ReactNode; readonly children: ReactNode },
  { readonly failed: boolean }
> {
  override state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  override render(): ReactNode {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
