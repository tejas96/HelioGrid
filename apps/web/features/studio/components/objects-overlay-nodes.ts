/**
 * The Objects layer's moving parts on the page (`StudioObjectsOverlay`), which the scene places
 * each frame (`ObjectsFollower`): the page fills them as it draws.
 */
export interface ObjectsOverlayNodes {
  /** Each thing's tag, by the thing's id. */
  readonly tags: Map<string, HTMLElement>;
  bar: HTMLElement | null;
  /** The bar's size, read when it is drawn and when it changes, never in a frame. */
  barSize: { readonly width: number; readonly height: number } | null;
  /** Asks the scene, which draws only on a change, for a frame: the bar changed its size. */
  redraw: (() => void) | null;
  knob: HTMLElement | null;
  /** The picked thing's size handles, in `sizeHandlesOf`'s order. */
  readonly sizes: (HTMLElement | null)[];
}

/** A new, empty set of the layer's parts. */
export const objectsOverlayNodes = (): ObjectsOverlayNodes => ({
  tags: new Map(),
  bar: null,
  barSize: null,
  redraw: null,
  knob: null,
  sizes: [],
});
