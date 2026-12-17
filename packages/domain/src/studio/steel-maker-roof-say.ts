import type { RoofMaterial } from './roof-material';
import type { FaceEdgeKind } from './roof-scene';

/**
 * What the sloped roofs' frames say of a table besides its parts (`T-M05-005`): each one a fact a card, a mark or the engineer's list names. They join the
 * maker's own notes (`SteelNote`).
 */

/** A fact a person gives once before the feet can stand true: each is asked on the card. */
export type RoofAsked =
  /** "How far apart are the rafters?" — hooks and flashed feet stand at the rail spacing until then. */
  | 'rafters'
  /** "How far apart are the ribs?" — the paper says "slide each to the nearest crest" until then. */
  | 'ribs'
  /** "Tap one rib" (or seam) — nothing snaps to a rib, and the paper says "slide each to the nearest crest". */
  | 'rib_at'
  /** "Tap one line of screws" — rail feet stand at the rule's spacing until then. */
  | 'purlins'
  /** "Purlin kind not known: the fixing is the installer's". */
  | 'purlin_kind'
  /** "Never on a lap rib: move the bracket one rib" — the laps were not tapped. */
  | 'laps'
  /** "Where may a clamp hold this panel?" — rail-less and cable frames wait for it. */
  | 'clamp_range'
  /** A rib's width at its crown: rail-less waits for it. */
  | 'rib_wide'
  /** "Is the sheet 0.5 mm or thicker?" — rail-less and short rails wait for it. */
  | 'sheet_mm'
  /** "Where do the cables pull?" — the cable frame waits for it. */
  | 'cable_anchor'
  /** "Add your maker first": a cable frame, an in-roof kit, a rail-less bracket or a pergola with no table typed. */
  | 'maker'
  /** "Prove there is no asbestos": a fibre cement sheet gets no steel until then. */
  | 'asbestos'
  /** "A solid board below?" — a country tile gets no hanger bolt until a person says yes. */
  | 'solid_board'
  /** "How thick is the slab?" and, under tiles, "How thick are the tiles?" — the hanger bolt waits for them. */
  | 'slab_mm'
  | 'tile_mm'
  /** "Ask the rail maker": a side steeper than 60°. */
  | 'rail_maker';

/** Why a table gets no steel on its roof: the roof's word, or the frame's limit. */
export type RoofNone =
  /** Glass, a skylight, thatch, a dome: no panel lies here. */
  | 'no_panels'
  /** The frame does not stand on this roof's material (an in-roof kit on a sheet, rail-less on tiles). */
  | 'not_here'
  /** Asbestos: never drilled. */
  | 'asbestos'
  /** A rib wider than the bracket takes, or a sheet thinner than it takes. */
  | 'rib_wide'
  | 'sheet_thin'
  /** Past the maker's slope (cable); under the kit's least slope (in-roof), or a membrane's 5°. */
  | 'too_steep'
  | 'too_flat'
  /** A country tile with no solid board below: no hanger bolt holds. */
  | 'no_board'
  /** A brick parapet takes no pull. */
  | 'brick'
  /** A panel outside the in-roof kit's sizes. */
  | 'kit_size'
  /** A roof of `other` whose likeness is not said yet: "What is it like?". */
  | 'what_like';

export type SteelRoofNote =
  | { readonly kind: 'no_frame'; readonly why: RoofNone; readonly material: RoofMaterial }
  | { readonly kind: 'asks'; readonly fact: RoofAsked }
  /**
   * "An engineer draws it": a curved roof's short rails on crest brackets, a vault, a pergola's long
   * overhang, a pergola's beams with no size.
   */
  | { readonly kind: 'engineer'; readonly why: 'curved' | 'vault' | 'overhang' | 'beams' }
  /** Rails on a membrane past 5°: each post sealed by a roofer. */
  | { readonly kind: 'roofer' }
  /** The hanger bolt reaches past the slab's share (60 %): a shorter bolt, the engineer decides; mm. */
  | { readonly kind: 'bolt_deep'; readonly mm: number; readonly mostMm: number }
  /** A rail up the slope that crosses fewer than two purlins: the fewest any rail of the table stands on. */
  | { readonly kind: 'few_supports'; readonly n: number }
  /** A bar would cross a ridge, a valley or a hip: it stops at its side's edge. */
  | { readonly kind: 'crosses'; readonly edge: FaceEdgeKind }
  /** A mansard's or a gambrel's steep part too short for a panel on its side: no rails there. */
  | { readonly kind: 'steep_short'; readonly m: number }
  /** Rafters, seams or purlins wider apart than the rail maker's spacing: the widest gap, m. */
  | { readonly kind: 'grid_wide'; readonly m: number }
  /** A rail's end hangs past its last support on a rafter, seam or purlin more than a third of the spacing, m. */
  | { readonly kind: 'hang_long'; readonly m: number }
  /** How wide the edge strip is and how many of the table's panels stand in it: once a table. */
  | { readonly kind: 'edge_strip'; readonly widthM: number; readonly panels: number }
  /** Rail-less: the clamped edge must cross the ribs, so the panels are turned first. */
  | { readonly kind: 'turn' }
  /**
   * Rail-less: clamp points with no rib in their range, the slide under one rib pitch that
   * lands the most (*Fit to the ribs*), and how many would still have none after it.
   */
  | {
      readonly kind: 'no_rib';
      readonly points: number;
      readonly slideM: number;
      readonly after: number;
    }
  /** The low edge the frame asks of its row: the screen writes it with `rowLowSet` on the yes. */
  | { readonly kind: 'low_set'; readonly m: number }
  /** Cable: the maker's table holds fewer anchors than line ends; the frame waits. */
  | { readonly kind: 'cable_anchors'; readonly anchors: number; readonly ends: number }
  /** Cable: the row cannot keep both the anchor spacing and its clamp range, or is sideways with no short-side clamps. */
  | { readonly kind: 'cable_cannot'; readonly why: 'spacing' | 'short_side' }
  /** Cable: a line would cross a hatch, a skylight or a drain (`thing`, where it has an id): the row splits there. */
  | { readonly kind: 'cable_crosses'; readonly why: 'opening' | 'drain'; readonly thing?: string }
  /** "The cables pull on the roof's edge: an engineer checks it". */
  | { readonly kind: 'pull_unknown' }
  /** In-roof: not one closed block, or nearer an edge than the kit's margin (m). */
  | { readonly kind: 'block_open' }
  | { readonly kind: 'block_margin'; readonly m: number }
  /** A pergola's free height under its lowest steel, and the raise up to the next 5 cm. */
  | { readonly kind: 'head_room'; readonly m: number; readonly raiseM: number }
  /** A pergola whose beams have no size yet: its head room is not final until an engineer sizes them. */
  | { readonly kind: 'head_room_open' }
  /** A pergola over a stair room or a tank keeps the free height over it, or steps up there. */
  | { readonly kind: 'over_thing'; readonly m: number; readonly thing?: string }
  /** Rail-less: a clamp point still off any rib, so the row takes rails on the roof's own feet. */
  | { readonly kind: 'rails_instead' }
  /** A side of a table this frame lays nothing on (a pergola's back side): an engineer draws it. */
  | { readonly kind: 'side_off'; readonly side: number };
