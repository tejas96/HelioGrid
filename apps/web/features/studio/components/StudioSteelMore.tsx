'use client';
import type { StudioScreen } from '@heliogrid/data/react';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import { IconButton, Pressable, ShellGlyph, type ShellGlyphName } from '@heliogrid/ui';
import type { Ref } from 'react';

type MoreStudio = Pick<StudioScreen, 'steel' | 'canRedo' | 'moves' | 'measure' | 'editing'>;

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

/** *Add a leg* (`M16`): legs to place, where the steel has lines of legs to add to. */
function AddLeg({
  add,
  words,
}: {
  add: (() => void) | null;
  words: StudioCanvasWords['steel']['hand']['place'];
}) {
  if (add === null) return null;
  return <MoreItem glyph="plus" name={words.addLeg} what={words.addWhat} onPress={add} />;
}

/**
 * More (`T-M05-005`, `M21`): the notes first, then the acts with their names. A phone holds Redo and
 * Measure here; a laptop has them in its left bar. An act whose screen is not there yet is left out, never
 * shown grey: a group with nothing in it is left out with it.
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
  const roofs = words.steel.roofs.sheets.more;
  const { more: has, moves: roofMoves } = steel.roofs;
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
        {editable ? (
          <div className="hg-steel-more-group">
            <h3 className="hg-steel-more-head">{words.steel.moreChange}</h3>
            {phone ? (
              <>
                <MoreItem
                  glyph="redo"
                  name={words.redo}
                  what={words.steel.redoWhat}
                  disabled={!studio.canRedo}
                  onPress={studio.moves.redo}
                />
                <AddLeg add={steel.legs.add} words={words.steel.hand.place} />
                <MoreItem
                  glyph="measure"
                  name={words.steel.measure}
                  what={words.steel.measureWhat}
                  onPress={() => {
                    steel.moves.close();
                    studio.measure.moves.toggle();
                  }}
                />
              </>
            ) : null}
            <MoreItem
              glyph="walkway"
              name={words.steel.walks.more.walks}
              what={words.steel.walks.more.walksWhat}
              onPress={steel.walks.moves.open}
            />
            <MoreItem
              glyph="layers"
              name={roofs.floor}
              what={roofs.floorWhat}
              onPress={roofMoves.openFloor}
            />
            {hand.slopeRoof === null ? null : (
              <MoreItem
                glyph="arrow-down"
                name={handWords.slope.title}
                what={handWords.slope.isLevel}
                onPress={() => {
                  if (hand.slopeRoof !== null) hand.moves.openSlope(hand.slopeRoof);
                }}
              />
            )}
            {hand.rod ? (
              <MoreItem
                glyph="bolt"
                name={handWords.act.rod}
                what={handWords.act.rodSaid(null)}
                onPress={hand.moves.openRod}
              />
            ) : null}
            {has.pergola ? (
              <MoreItem
                glyph="canopy"
                name={roofs.pergola}
                what={roofs.pergolaWhat}
                onPress={() => roofMoves.openFrame('pergola')}
              />
            ) : null}
            {has.ribs ? (
              <MoreItem
                glyph="lines"
                name={roofs.ribs}
                what={roofs.ribsWhat}
                onPress={() => roofMoves.openFrame('ribs')}
              />
            ) : null}
          </div>
        ) : null}
        <div className="hg-steel-more-group">
          <h3 className="hg-steel-more-head">{words.steel.moreShare}</h3>
          <MoreItem
            glyph="list-bullet"
            name={handWords.list.title}
            what={handWords.list.rows(hand.rowsCount)}
            onPress={hand.moves.openRows}
          />
          <MoreItem
            glyph="eye"
            name={views.customer}
            what={views.customerWhat}
            onPress={() => steel.views.moves.open('customer')}
          />
          <MoreItem
            glyph="steps"
            name={views.build}
            what={views.buildWhat}
            onPress={() => steel.views.moves.open('build')}
          />
          {steel.views.walkable ? (
            <MoreItem
              glyph="person-standing"
              name={views.walk}
              what={views.walkWhat}
              onPress={() => steel.views.moves.open('walk')}
            />
          ) : null}
          {editable ? (
            <MoreItem
              glyph="shield-check"
              name={words.steel.follow.frames.more}
              what={words.steel.follow.frames.moreWhat}
              onPress={() => steel.moves.openOwn('frames')}
            />
          ) : null}
          <MoreItem
            glyph="clipboard"
            name={words.steel.follow.engineer.more}
            what={words.steel.follow.engineer.moreWhat}
            onPress={() => steel.moves.openOwn('engineer')}
          />
        </div>
      </div>
    </section>
  );
}
