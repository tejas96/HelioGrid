'use client';
import { type RefObject, useEffect, useMemo, useRef, useState } from 'react';

/** The room the bars take at the top and the foot of the canvas, in CSS pixels. */
export interface ChromeRoom {
  readonly top: number;
  readonly bottom: number;
  /** How far a part open at the canvas's start reaches in (a list beside its tool); 0 with none. */
  readonly start: number;
  /** How far the part at the foot reaches in from the canvas's end, where it stands there (a laptop's sheet); else 0. */
  readonly end: number;
  /** The part at the foot as it stands, its height up from the canvas's end: a mark keeps clear of it. */
  readonly foot: { readonly left: number; readonly right: number; readonly tall: number } | null;
  /** Each block of tools over the map, from the canvas's corner: a mark keeps clear of them too. */
  readonly tools: readonly {
    readonly left: number;
    readonly top: number;
    readonly wide: number;
    readonly high: number;
  }[];
  /** The canvas itself. */
  readonly wide: number;
  readonly high: number;
}

const NONE: ChromeRoom = {
  ...{ top: 0, bottom: 0, start: 0, end: 0, wide: 0, high: 0 },
  foot: null,
  tools: [],
};

const sameRoom = (a: ChromeRoom, b: ChromeRoom): boolean => JSON.stringify(a) === JSON.stringify(b);

/** The room as the canvas is laid out now. */
function roomIn(
  box: HTMLElement,
  upper: HTMLElement | null,
  lower: HTMLElement | null,
): ChromeRoom {
  const side = box.querySelector('[data-side-room]')?.getBoundingClientRect();
  const beside = {
    top: upper === null ? 0 : upper.offsetTop + upper.offsetHeight,
    start: side === undefined ? 0 : Math.round(side.right - box.getBoundingClientRect().left),
    ...{ wide: box.offsetWidth, high: box.offsetHeight },
    tools: [...box.querySelectorAll<HTMLElement>(':scope > .hg-studio-tools')].map((tools) => ({
      ...{ left: tools.offsetLeft, top: tools.offsetTop },
      ...{ wide: tools.offsetWidth, high: tools.offsetHeight },
    })),
  };
  if (lower === null) return { ...beside, bottom: 0, end: 0, foot: null };
  // A part standing on the foot's top edge, over the map (the height map's line over a roof's
  // sheet), is the foot's too: the roof is framed above it, never under it.
  const over = lower.querySelector<HTMLElement>(':scope > [data-over-foot]');
  const { offsetLeft: left, offsetWidth, offsetTop } = lower;
  const tall = box.offsetHeight - offsetTop - Math.min(0, over?.offsetTop ?? 0);
  const foot = { left, right: left + offsetWidth, tall };
  // A part its stylesheet stands at the end (`--hg-room: end`) takes the end's room, not the foot's: the
  // view slides over beside it, never squeezed above it.
  if (getComputedStyle(lower).getPropertyValue('--hg-room').trim() === 'end') {
    return { ...beside, bottom: 0, end: Math.max(0, box.offsetWidth - left), foot };
  }
  return { ...beside, bottom: tall, end: 0, foot };
}

/**
 * The web's measure of the canvas's bars: how far the head reaches down, and how far the part at
 * the foot reaches up — the bar, or the panel open in its place (a roof's sheet, Roofs, the
 * material picker) — so the camera frames the site in the room between them; and how far a part that
 * takes the start's room (`data-side-room`) reaches in. It follows every resize.
 */
export function useChromeRoom(
  /**
   * Which part holds the foot (the bar, or a panel in its place), and what stands over it: each new
   * value measures again.
   */
  holder: string,
  frame: RefObject<HTMLDivElement | null>,
): {
  readonly top: RefObject<HTMLDivElement | null>;
  readonly bottom: RefObject<HTMLDivElement | null>;
  readonly room: ChromeRoom;
} {
  const top = useRef<HTMLDivElement>(null);
  // The part at the foot is a new node each time another part takes its place: each one is watched,
  // or the room stays measured for the node that left.
  const [lowerNode, setLowerNode] = useState<HTMLDivElement | null>(null);
  const bottom = useMemo<RefObject<HTMLDivElement | null>>(() => {
    let node: HTMLDivElement | null = null;
    return {
      get current() {
        return node;
      },
      set current(next) {
        node = next;
        setLowerNode(next);
      },
    };
  }, []);
  const [room, setRoom] = useState<ChromeRoom>(NONE);
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new holder of the foot, or a new node of it, is a new node to watch
  useEffect(() => {
    // Each part's resting place in the frame's layout, never its box on the screen: a panel still
    // sliding up as it opens would read short.
    const measure = () => {
      const box = frame.current;
      if (box === null) return;
      const next = roomIn(box, top.current, bottom.current);
      setRoom((was) => (sameRoom(was, next) ? was : next));
      // The part at the foot's height above the frame's own padding, for a message that must stand
      // over it (`studio-tools.css`).
      const padding = Number.parseFloat(getComputedStyle(box).paddingBottom) || 0;
      box.style.setProperty('--hg-foot-room', `${Math.max(0, next.bottom - padding)}px`);
    };
    const observer = new ResizeObserver(measure);
    for (const node of [frame.current, top.current, bottom.current]) {
      if (node !== null) observer.observe(node);
    }
    measure();
    return () => observer.disconnect();
  }, [holder, lowerNode]);
  return { top, bottom, room };
}
