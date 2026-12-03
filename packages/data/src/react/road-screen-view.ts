import type {
  Coordinate,
  GroundPoint,
  RoadNote,
  RoadPhoto,
  RoadSide,
  RoadView,
  SiteLineUp,
} from '@heliogrid/domain';

/** A roof's top edge as the road view draws it: its outline at its true place, and its height. */
export interface RoadRoofEdge {
  readonly ring: readonly GroundPoint[];
  readonly topM: number;
}

/** A street photo as the map provider's viewer names it. */
export interface RoadPhotoFound extends Coordinate {
  readonly id: string;
}

/**
 * The road view (`T-M05-002`, part i): the map provider's street photo of the house with the design
 * drawn on it. The screen holds the provider's viewer and tells its answers here; every rule — which
 * photo stands for a side, where the camera stands, what is saved — is this hook's.
 */
export interface RoadScreen {
  /** The road view can open: the site has its pin, and a roof stands. */
  readonly offered: boolean;
  /** What focus mode reads of it: closed, beside the design or big; `null` where it cannot open. */
  readonly focus: 'closed' | 'beside' | 'big' | null;
  readonly view: RoadView;
  /** The design may not stand beside the photo: its own picture, or the grid (the provider's terms). */
  readonly bigOnly: boolean;
  /** The reader may line the house up. */
  readonly editor: boolean;
  /** The one note the big view says; `null` for none. */
  readonly note: RoadNote;
  /** The line-up in force, live under a drag. */
  readonly lineUp: SiteLineUp;
  /** A person lined this house up. */
  readonly linedUp: boolean;
  /** How far the design is moved under the photo, in metres: the sheet's one figure. */
  readonly movedM: number;
  /** The middle of the roofs; `null` with no roof. */
  readonly house: GroundPoint | null;
  /** Every roof's top edge, at its true place on the ground. */
  readonly edges: readonly RoadRoofEdge[];
  /** Where the provider is asked for each side's photo; `null` with no roof. */
  readonly asks: Readonly<Record<RoadSide, Coordinate>> | null;
  /** The photo shown now: the side's own, or the one the person walked to. */
  readonly photo: RoadPhoto | null;
  /** The street's height under the photo shown, above the site's ground. */
  readonly streetM: number;
  /** A point of the globe on the site's ground, and back: the provider speaks in the first. */
  readonly toGround: (point: Coordinate) => GroundPoint;
  readonly toCoordinate: (point: GroundPoint) => Coordinate;
  readonly moves: RoadMoves;
}

export interface RoadMoves {
  /** The tool: opens beside the design, or big where it may not stand beside it; closes when open. */
  toggle(): void;
  close(): void;
  /** The street photo big, the design small; and back. */
  big(): void;
  beside(): void;
  side(side: RoadSide): void;
  /** The provider answered: every photo it gave, from every ask. None of them: it holds none here. */
  found(photos: readonly RoadPhotoFound[]): void;
  /** The provider did not answer, or refused. */
  failed(): void;
  retry(): void;
  /** The person walked to another photo, in the photo or by the camera on the design. */
  walked(photo: RoadPhotoFound): void;
  lineUp(): void;
  /** Done, × or Esc on the sheet: what was moved stays, and Undo takes it back. */
  done(): void;
  /** A drag of the roof's edge: shown live, and saved once when `done`. */
  drag(lineUp: SiteLineUp, done: boolean): void;
  /** One arrow of the sheet: across the photo, or the lift; one Undo step. */
  nudge(right: number, up: number, headingDeg: number): void;
  /** An arrow key: keys pressed close together are one Undo step. */
  key(right: number, up: number, headingDeg: number, steps: number): void;
  /** Back to automatic: the person's line-up goes. */
  reset(): void;
  shutNote(): void;
  /** The way back: the sheet, then the big view, then the road view. */
  back(): void;
}
