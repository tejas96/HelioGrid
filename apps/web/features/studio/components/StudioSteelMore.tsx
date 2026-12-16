'use client';
import type { StudioScreen } from '@heliogrid/data/react';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import { IconButton, Pressable, ShellGlyph, type ShellGlyphName } from '@heliogrid/ui';
import type { ReactNode, Ref } from 'react';

type MoreStudio = Pick<
  StudioScreen,
  'steel' | 'canRedo' | 'moves' | 'measure' | 'editing' | 'panels'
>;

/** One act under More: its glyph, its name and what it does, in plain words. */
function MoreItem({
  glyph,
  name,
  what,
  disabled = false,
  onPress,
}: {
  glyph: ShellGlyphName;
  name: string;
  what: string;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable className="hg-steel-more-item" disabled={disabled} onPress={onPress}>
      <ShellGlyph name={glyph} size="md" tone="current" />
      <span className="hg-steel-more-said">
        <b>{name}</b>
        <span>{what}</span>
      </span>
      <ShellGlyph name="chevron-right" size="md" tone="current" />
    </Pressable>
  );
}

/** A group under its heading; with nothing in it, it is left out. */
function MoreGroup({ head, children }: { head: string; children: ReactNode }) {
  return (
    <div className="hg-steel-more-group">
      <h3 className="hg-steel-more-head">{head}</h3>
      {children}
    </div>
  );
}

/**
 * *Change* (§13, `M21`): a phone's Redo and *Add a leg* first, then walkways, the lightning rod and the
 * floor, and a phone's Measure last. A laptop holds Redo, Add leg and Measure in its left bar.
 */
function ChangeGroup({
  studio,
  words,
  phone,
}: {
  studio: MoreStudio;
  words: StudioCanvasWords;
  phone: boolean;
}) {
  const { steel } = studio;
  const { hand } = steel;
  const roofs = words.steel.roofs.sheets.more;
  const handWords = words.steel.rows;
  const place = words.steel.hand.place;
  // The design's rod opens on its own foot; with none yet, the Panels step puts one on the roof.
  const rod = hand.rod
    ? () => hand.moves.openRod(null)
    : () => {
        steel.moves.toPanels();
        studio.panels.safetyMoves.openSafety();
      };
  return (
    <MoreGroup head={words.steel.moreChange}>
      {phone ? (
        <MoreItem
          glyph="redo"
          name={words.redo}
          what={words.steel.redoWhat}
          disabled={!studio.canRedo}
          onPress={studio.moves.redo}
        />
      ) : null}
      {phone && steel.legs.add !== null ? (
        <MoreItem
          glyph="post-plus"
          name={place.addLeg}
          what={place.addWhat}
          onPress={steel.legs.add}
        />
      ) : null}
      <MoreItem
        glyph="walkway"
        name={words.steel.walks.more.walks}
        what={words.steel.walks.more.walksWhat}
        onPress={steel.walks.moves.open}
      />
      <MoreItem
        glyph="rod"
        name={handWords.act.rod}
        what={handWords.act.rodSaid(null)}
        onPress={rod}
      />
      <MoreItem
        glyph="slab"
        name={roofs.floor}
        what={roofs.floorWhat}
        onPress={steel.roofs.moves.openFloor}
      />
      {steel.roofs.more.pergola ? (
        <MoreItem
          glyph="canopy"
          name={roofs.pergola}
          what={roofs.pergolaWhat}
          onPress={() => steel.roofs.moves.openFrame('pergola')}
        />
      ) : null}
      {steel.roofs.more.ribs ? (
        <MoreItem
          glyph="lines"
          name={roofs.ribs}
          what={roofs.ribsWhat}
          onPress={() => steel.roofs.moves.openFrame('ribs')}
        />
      ) : null}
      {phone ? (
        <MoreItem
          glyph="measure"
          name={words.steel.measure}
          what={words.steel.measureWhat}
          onPress={() => {
            steel.moves.close();
            studio.measure.moves.toggle();
          }}
        />
      ) : null}
    </MoreGroup>
  );
}

/**
 * More (`T-M05-005`, `M21`): the notes first, then two short groups with headings, *Change* and *See and
 * share*. A phone holds Redo, Add a leg, Measure and All steel here; a laptop has them in its left bar.
 * An act whose screen is not there yet is left out, never shown grey.
 */
export function StudioSteelMore({
  studio,
  words,
  phone,
  footRef,
}: {
  studio: MoreStudio;
  words: StudioCanvasWords;
  phone: boolean;
  footRef: Ref<HTMLElement> | null;
}) {
  const { steel } = studio;
  const notes = steel.more?.notes ?? 0;
  const editable = studio.editing.kind === 'editor';
  const views = words.steel.views.more;
  const { hand } = steel;
  const handWords = words.steel.rows;
  return (
    <section
      ref={footRef}
      className="hg-studio-glass hg-panels-card hg-steel-sheet"
      data-part="steel-more"
      aria-label={words.steel.moreTitle}
    >
      <div className="hg-panels-page">
        <div className="hg-panels-head">
          <span className="hg-panels-names">
            <span className="hg-panels-title">{words.steel.moreTitle}</span>
          </span>
          <IconButton label={words.closeCard} variant="ghost" onClick={steel.moves.close}>
            <ShellGlyph name="close" size="md" />
          </IconButton>
        </div>
        {notes > 0 ? (
          <Pressable className="hg-steel-more-item" onPress={steel.moves.openNotes}>
            <ShellGlyph name="info" size="md" tone="current" />
            <span className="hg-steel-more-said">
              <b>{words.steel.notesTitle(notes)}</b>
              <span>{words.steel.notesTook}</span>
            </span>
            <span className="hg-steel-count" aria-hidden="true">
              {notes}
            </span>
            <ShellGlyph name="chevron-right" size="md" tone="current" />
          </Pressable>
        ) : null}
        {editable ? <ChangeGroup {...{ studio, words, phone }} /> : null}
        <MoreGroup head={words.steel.moreShare}>
          <MoreItem
            glyph="people"
            name={views.customer}
            what={views.customerWhat}
            onPress={() => steel.views.moves.open('customer')}
          />
          {phone ? (
            <MoreItem
              glyph="layers"
              name={handWords.list.title}
              what={handWords.list.rows(hand.rowsCount)}
              onPress={hand.moves.openRows}
            />
          ) : null}
          <MoreItem
            glyph="play"
            name={views.build}
            what={views.buildWhat}
            onPress={() => steel.views.moves.open('build')}
          />
          {steel.views.walkable ? (
            <MoreItem
              glyph="person-under"
              name={views.walk}
              what={views.walkWhat}
              onPress={() => steel.views.moves.open('walk')}
            />
          ) : null}
          {editable ? (
            <MoreItem
              glyph="frame-side"
              name={words.steel.follow.frames.more}
              what={words.steel.follow.frames.moreWhat}
              onPress={() => steel.moves.openOwn('frames')}
            />
          ) : null}
          <MoreItem
            glyph="signature"
            name={words.steel.follow.engineer.more}
            what={words.steel.follow.engineer.moreWhat}
            onPress={() => steel.moves.openOwn('engineer')}
          />
        </MoreGroup>
      </div>
    </section>
  );
}
