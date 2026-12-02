'use client';
import type { ComponentProps } from 'react';

/** How dark a shadow falls on a picture, which holds its own light already. */
const STRENGTH = 0.55;

/**
 * The material that draws only the shade that falls on a picture — the site's picture under the
 * shade catcher, and a drawn roof's top that wears it: one darkness for both, so a shadow that
 * crosses from the ground onto a roof stays one shadow.
 */
export function PictureShadeMaterial(props: ComponentProps<'shadowMaterial'>) {
  return <shadowMaterial transparent opacity={STRENGTH} {...props} />;
}
