'use client';
import { useFrame } from '@react-three/fiber';
import type { RefObject } from 'react';
import { type SceneScreen, screenOfFrame } from './scene-screen';

/** The scene's small followers (`StudioScene`): each does one thing on every frame drawn. */

/**
 * Keeps the page's pin marker on the pin: each drawn frame puts its tip where the pin lands on the
 * screen, and hides it while the pin is behind the camera. The marker is the page's own, never
 * drawn into the scene.
 */
export function PinFollower({
  label,
  screen,
}: {
  label: RefObject<HTMLElement | null>;
  screen: SceneScreen;
}) {
  useFrame(({ camera, size }) => {
    const node = label.current;
    if (node === null) return;
    // The pin's point on the ground, where the marker's tip stands, in the frame being drawn.
    const at = screenOfFrame(screen, camera, size)(0, 0, 0);
    node.dataset.hidden = String(at === null);
    if (at !== null)
      node.style.transform = `translate(-50%, -100%) translate(${at.x}px, ${at.y}px)`;
  });
  return null;
}

/**
 * Hands each drawn frame's gap to the view's detail, which steps down while frames run slow.
 * Compare's frames, drawn twice, are not judged (L8): Compare never lowers the view's detail.
 */
export function FrameClock({
  onFrame,
  judging,
}: {
  onFrame: (gapMs: number) => void;
  judging: boolean;
}) {
  useFrame((_, delta) => {
    if (judging) onFrame(delta * MS_PER_S);
  });
  return null;
}
const MS_PER_S = 1_000;
