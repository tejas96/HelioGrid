'use client';
import {
  type SizeLaid,
  type StudioScreen,
  steelSizesLaid,
  useViewCalm,
  type WorldPoint,
} from '@heliogrid/data/react';
import {
  type SteelScreenOf,
  steelBayTapped,
  steelPartsNear,
  steelPartTapped,
  steelRodTapped,
} from '@heliogrid/data/react/studio';
import type { ScreenBox, ScreenProjector } from '@heliogrid/domain';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import { Pressable, useFormat } from '@heliogrid/ui';
import {
  type RefObject,
  useEffect,
  useImperativeHandle,
  useInsertionEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { ChromeRoom } from '../hooks/use-chrome-room';
import { useFlashOn } from '../hooks/use-flash-on';
import { steelViewOpen } from './StudioSteelViews';
import {
  followMark,
  keptOf,
  leadOf,
  sizeLineOf,
  sizeMovedOf,
  worldOnScreen,
} from './steel-marks-lines';
import { markWidthReader, sizeSayOf } from './steel-marks-say';

/**
 * The sizes on the steel (`T-M05-005`, §9, `M03`–`M06`, `E19`): marks over the 3D, placed on the screen
 * by the studio's one rule, never on each other, on a button or off the screen. While the view moves
 * they keep their place on the steel and none is added; once it stops they settle again, with a fade
 * (none with less motion). A tap on one opens its number or picks its part. A tap on the steel itself
 * picks the nearest bar within a finger (§14 row 122).
 */

/** What the scene hands the marks each frame it draws, and a tap on the map. */
export interface SteelMarksHandle {
  /** Where the world falls on the screen now, the screen's size, and where the eye stands and looks. */
  frame(
    screen: ScreenProjector,
    size: { readonly width: number; readonly height: number },
    eye: { readonly x: number; readonly y: number; readonly z: number },
    turn: { readonly x: number; readonly y: number; readonly z: number; readonly w: number },
  ): void;
  /** A tap on the map that no mark took: the steel's while its step is in hand. */
  tapAt(clientX: number, clientY: number): boolean;
}

/** The marks' own part of the scene's props: the handle the scene feeds. */
interface SizesHeld {
  readonly handle: RefObject<SteelMarksHandle | null>;
}

/** A tap on the map: the steel's first, in the Structure step; else the map's own. */
export const steelTapFirst =
  ({ handle }: SizesHeld, mapTap: (x: number, y: number) => void) =>
  (x: number, y: number) => {
    if (handle.current?.tapAt(x, y) !== true) mapTap(x, y);
  };

/**
 * A tap on the steel: a lightning rod opens on its own foot; else the part within a finger is picked —
 * a bar or a long bar's join, the next one under it on a second tap; else, with nothing picked, an empty
 * bay takes a brace; else the picked part is let go.
 */
function steelTapped(
  steel: StudioScreen['steel'],
  drawn: StudioScreen['steelDrawn'],
  screenOf: SteelScreenOf,
  at: { readonly x: number; readonly y: number },
): void {
  const { made } = drawn;
  const rod = steelRodTapped(drawn.rods, screenOf, at);
  if (rod !== null) {
    steel.hand.moves.openRod(rod);
    return;
  }
  if (made === null) return;
  const part = steelPartTapped(steelPartsNear(made, screenOf, at), steel.sizes?.part?.pick ?? null);
  const loose = part === null && steel.editable && steel.sizes?.part == null;
  const bay = loose ? steelBayTapped(made, screenOf, at) : null;
  if (bay !== null) steel.hand.moves.braceAt(bay.table, bay.line);
  else steel.moves.pickPart(part);
}

const NONE: readonly SizeLaid[] = [];
/** The eye's stand, to the mm and the thousandth: a frame drawn for anything else moves no mark. */
const STAND_DIGITS = 3;

type SteelMarksStudio = Pick<StudioScreen, 'steel' | 'steelDrawn' | 'units' | 'view'>;

/** Where a mark stands, as one word: a mark at a new place fades in. */
const placeOf = (one: SizeLaid): string => `${one.box.x},${one.box.y}`;

/** One mark: its words, and a press on it where it has an act — a whole finger tall (§13). */
function Mark({
  one,
  fresh,
  flash,
  words,
  onOpen,
}: {
  one: SizeLaid;
  fresh: boolean;
  /** Its row's steel changed by itself while the step was away: it flashes once. */
  flash: boolean;
  words: StudioCanvasWords['steel']['marks'];
  onOpen: (one: SizeLaid) => void;
}) {
  const { opens } = one.mark;
  return (
    <span
      className="hg-steel-mark"
      data-mark={one.mark.id}
      data-kind={one.mark.kind}
      data-tone={one.tone ?? undefined}
      data-fresh={fresh}
      data-flash={flash}
      style={{ left: one.box.x, top: one.box.y, width: one.box.w, height: one.box.h }}
    >
      {one.text}
      {opens === null ? null : (
        <Pressable
          className="hg-steel-mark-hit"
          accessibilityLabel={'pick' in opens ? words.show(one.text) : words.change(one.text)}
          ripple="none"
          onPress={() => onOpen(one)}
        />
      )}
    </span>
  );
}

/** A size's lines: its own with its ticks, and the thin one to a mark beside its point. */
function Lines({ one, fresh }: { one: SizeLaid; fresh: boolean }) {
  const size = sizeLineOf(one.a, one.b);
  const lead = leadOf(one.from, one.box, one.far);
  return (
    <g
      data-mark={one.mark.id}
      data-tone={one.tone ?? undefined}
      data-fresh={fresh}
      className="hg-steel-dim"
    >
      <path data-line="edge" className="hg-steel-dim-edge" d={`${size}${lead}`} />
      <path data-line="size" d={size} />
      <path data-line="lead" className="hg-steel-dim-lead" d={lead} />
      {one.far || one.b === null ? <circle cx={one.from.x} cy={one.from.y} r="2.6" /> : null}
    </g>
  );
}

export function StudioSteelMarks({
  sizes,
  studio,
  words,
  free,
  desktop,
}: {
  sizes: SizesHeld;
  studio: SteelMarksStudio;
  words: StudioCanvasWords;
  /** The room the bars and the tools take over the map. */
  free: ChromeRoom;
  /** A laptop's screen: 18 marks; a phone's, 9. */
  desktop: boolean | null;
}) {
  const { steel, units } = studio;
  // A view of the steel (the walk, the leg plan, what the customer sees) has its own marks and taps.
  const view = steel.here && !steelViewOpen(steel.foot) ? steel.sizes : null;
  const phone = desktop === false;
  const format = useFormat();
  const layer = useRef<HTMLDivElement>(null);
  const calm = useViewCalm();
  const flashing = useFlashOn(steel.flash);
  const say = useMemo(
    () => sizeSayOf(words.steel.marks, format, units, phone),
    [words, format, units, phone],
  );
  const kept = useMemo<readonly ScreenBox[]>(() => keptOf(free), [free]);
  // Each laying draws its marks anew (`times`), so nothing the moving view wrote on a node stays;
  // only a mark that changed its place fades in.
  const [laid, setLaid] = useState<{
    readonly marks: readonly SizeLaid[];
    readonly was: ReadonlyMap<string, string>;
    readonly times: number;
  }>({ marks: NONE, was: new Map(), times: 0 });
  const seen = useRef<{
    screen: ScreenProjector | null;
    size: { readonly width: number; readonly height: number };
    eye: { readonly x: number; readonly y: number; readonly z: number };
    stand: string;
  }>({ screen: null, size: { width: 0, height: 0 }, eye: { x: 0, y: 0, z: 0 }, stand: '' });
  const widthOf = useRef<((text: string) => number) | null>(null);

  /** Lay the marks again for the view as it stands now. */
  const lay = () => {
    const { screen, size, eye } = seen.current;
    const marks = (() => {
      if (view === null || screen === null) return NONE;
      widthOf.current ??= markWidthReader(layer.current);
      const onScreen = worldOnScreen(screen);
      const screenOf = (point: WorldPoint) => {
        const at = onScreen(point);
        const far = Math.hypot(point[0] - eye.x, point[2] - eye.y, -point[1] - eye.z);
        return at === null ? null : { ...at, far };
      };
      const room = { w: size.width, h: size.height, keep: kept, phone };
      return steelSizesLaid(view, screenOf, room, say, widthOf.current);
    })();
    setLaid((now) =>
      now.marks.length === 0 && marks.length === 0
        ? now
        : {
            marks,
            was: new Map(now.marks.map((one) => [one.mark.id, placeOf(one)])),
            times: now.times + 1,
          },
    );
  };
  /** While the view moves, each mark goes with its point on the steel. */
  const follow = () => {
    const { screen } = seen.current;
    const root = layer.current;
    if (screen === null || root === null) return;
    const onScreen = worldOnScreen(screen);
    for (const one of laid.marks) followMark(root, one, sizeMovedOf(one, onScreen));
  };
  const latest = useRef({ lay, follow, studio, moved: calm.moved });
  useInsertionEffect(() => {
    latest.current = { lay, follow, studio, moved: calm.moved };
  });

  useImperativeHandle(
    sizes.handle,
    () => ({
      frame(screen, size, eye, turn) {
        const stand = [eye.x, eye.y, eye.z, turn.x, turn.y, turn.z, turn.w, size.width, size.height]
          .map((n) => n.toFixed(STAND_DIGITS))
          .join('|');
        const moved = stand !== seen.current.stand;
        seen.current = { screen, size, eye, stand };
        if (!moved) return;
        latest.current.follow();
        latest.current.moved();
      },
      tapAt(clientX, clientY) {
        const { steel: now, steelDrawn, view: shown } = latest.current.studio;
        const { screen } = seen.current;
        const root = layer.current;
        const busy = !now.here || steelViewOpen(now.foot) || shown !== '3d';
        const nothing = steelDrawn.made === null && steelDrawn.rods.length === 0;
        if (busy || nothing || screen === null || root === null) return false;
        // An offer stands open: a thumb on the steel never throws it away, nor picks a part of it.
        if (steelDrawn.look === 'offer') return true;
        const box = root.getBoundingClientRect();
        const at = { x: clientX - box.left, y: clientY - box.top };
        steelTapped(now, steelDrawn, (east, north, up) => screen(east, up, -north), at);
        return true;
      },
    }),
    [],
  );
  // Laid again for new sizes, words or room, and once the view has stood still.
  // biome-ignore lint/correctness/useExhaustiveDependencies: each of these lays the marks anew
  useEffect(() => latest.current.lay(), [view, say, kept, phone, calm.still]);

  if (!steel.here) return null;
  const { width, height } = seen.current.size;
  const open = (one: SizeLaid) => steel.moves.openSize(one.mark.opens);
  const fresh = (one: SizeLaid) => laid.was.get(one.mark.id) !== placeOf(one);
  return (
    <div ref={layer} className="hg-steel-marks">
      <svg width={width} height={height} aria-hidden="true">
        {laid.marks.map((one) => (
          <Lines key={`${one.mark.id}@${laid.times}`} one={one} fresh={fresh(one)} />
        ))}
      </svg>
      {laid.marks.map((one) => (
        <Mark
          key={`${one.mark.id}@${laid.times}`}
          one={one}
          fresh={fresh(one)}
          flash={flashing.has(one.mark.table)}
          words={words.steel.marks}
          onOpen={open}
        />
      ))}
    </div>
  );
}
