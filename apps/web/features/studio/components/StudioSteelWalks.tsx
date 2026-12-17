'use client';
import type { WalkListed, WalkOfferView, WalksOffersView } from '@heliogrid/data/react';
import {
  Button,
  Checkbox,
  Chip,
  IconButton,
  Pressable,
  ShellGlyph,
  useFormat,
} from '@heliogrid/ui';
import { useState } from 'react';
import { StudioSteelWalkBars } from './StudioSteelWalkBars';
import { StudioSteelWalkOne } from './StudioSteelWalkOne';
import type { WalksFacts } from './walks-facts';

/**
 * The walkways at the foot of the Structure step (`T-M05-005`): the paths offered (`K01`, `K03`,
 * `K04`, `E26`), from More with the walkways already laid listed first, each opening its own sheet; one
 * walkway's choices (`K02`), drawing one, and its ends and corners (`K07`). An offer has ×, which means
 * *not now*; a sheet that changes the steel has *Undo* and *Done*.
 */

export function StudioSteelWalks(facts: WalksFacts) {
  const { walks } = facts;
  const open = walks.open;
  if (open === null) return null;
  if (open.kind === 'one' && walks.one !== null)
    return <StudioSteelWalkOne {...facts} one={walks.one} />;
  if (
    (open.kind === 'draw' || open.kind === 'shape') &&
    (walks.drawing !== null || walks.shape !== null)
  )
    return <StudioSteelWalkBars {...facts} />;
  if (walks.offers !== null) return <OffersSheet {...facts} offers={walks.offers} />;
  if (open.kind === 'offers' && walks.waiting !== null)
    return <WaitingSheet {...facts} waiting={walks.waiting} />;
  return null;
}

/**
 * The offers sheet while its list is not in: rows that wait, or that it could not be worked out, with
 * *Try again*. The sheet stands from the first frame, so More's tap is answered at once.
 */
function WaitingSheet({
  waiting,
  ...facts
}: WalksFacts & { waiting: NonNullable<WalksFacts['walks']['waiting']> }) {
  const { walks, words, footRef } = facts;
  const own = words.steel.walks;
  const title = own.title('floor', false);
  return (
    <section
      ref={footRef}
      className="hg-studio-glass hg-panels-card hg-steel-sheet hg-walks-sheet"
      data-part="steel-walks"
      aria-label={title}
      aria-busy={waiting === 'asking'}
    >
      <div className="hg-panels-page">
        <div className="hg-panels-head">
          <span className="hg-panels-names">
            <span className="hg-panels-title">{title}</span>
          </span>
          <IconButton label={words.closeCard} variant="ghost" onClick={walks.moves.close}>
            <ShellGlyph name="close" size="md" />
          </IconButton>
        </div>
        {waiting === 'asking' ? (
          <ul className="hg-walks-offers" aria-label={own.asking}>
            {WAITING_ROWS.map((row) => (
              <li key={row} className="hg-walks-waiting hg-skeleton" />
            ))}
          </ul>
        ) : (
          <div className="hg-walks-failed" role="alert">
            <span className="hg-panels-line">{own.failed}</span>
            <Button variant="secondary" size="md" onClick={waiting.failed}>
              {words.tryAgain}
            </Button>
          </div>
        )}
      </div>
    </section>
  );
}
const WAITING_ROWS = [0, 1, 2] as const;

/** "How often do people clean, and for how long?", asked once: two short rows of answers. */
function UseAsk({ offers, facts }: { offers: WalksOffersView; facts: WalksFacts }) {
  const own = facts.words.steel.walks.use;
  const [days, setDays] = useState<number | null>(null);
  const [asking, setAsking] = useState(false);
  const told = offers.use;
  if (told !== null && !asking)
    return (
      <p className="hg-walks-use-told">
        <span>{own.told(told.days, told.hours)}</span>
        <Button variant="ghost" size="sm" onClick={() => setAsking(true)}>
          {own.change}
        </Button>
      </p>
    );
  return (
    <fieldset className="hg-walks-use">
      <legend className="hg-walks-use-ask">{own.ask}</legend>
      <span className="hg-walks-chips">
        {own.days.map((one) => (
          <Chip key={one.days} active={days === one.days} onClick={() => setDays(one.days)}>
            {one.label}
          </Chip>
        ))}
      </span>
      {days === null ? null : (
        <span className="hg-walks-chips">
          {own.hours.map((one) => (
            <Chip
              key={one.hours}
              onClick={() => {
                facts.walks.moves.setUse({ days, hours: one.hours });
                setAsking(false);
                setDays(null);
              }}
            >
              {one.label}
            </Chip>
          ))}
        </span>
      )}
    </fieldset>
  );
}

/** One path offered: where it runs and how long, what it is, and its tick. */
function OfferRow({ offer, facts }: { offer: WalkOfferView; facts: WalksFacts }) {
  const format = useFormat();
  const own = facts.words.steel.walks;
  const length = format.steelLength(offer.lengthM, facts.units);
  const raised = offer.heightM !== null;
  const title = own.offerTitle(
    {
      why: offer.why,
      rows: offer.rows,
      raised,
      ridge: offer.ridge,
      door: offer.door,
    },
    length,
  );
  const metres = (value: number) => format.steelLength(value, facts.units);
  const what = (() => {
    if (offer.wayIn !== null) return own.wayIn(metres(offer.wayIn.widthM), offer.wayIn.source);
    if (offer.brings > 0 && raised && offer.why !== 'front') return own.brings(offer.brings);
    if (offer.kind === 'path')
      return own.free(offer.narrow && offer.freeM !== null ? metres(offer.freeM) : null);
    return own.what(offer.kind, {
      made: own.made(offer.made),
      width: metres(offer.widthM),
      height: metres(offer.heightM ?? 0),
    });
  })();
  return (
    <li className="hg-walks-offer">
      <ShellGlyph name="walkway" size="md" tone="current" />
      <span className="hg-walks-offer-said">
        <b>{title}</b>
        <span className="hg-panels-line">{what}</span>
      </span>
      <Checkbox
        checked={offer.ticked}
        ariaLabel={title}
        onChange={() => facts.walks.moves.tick(offer.key)}
      />
    </li>
  );
}

/** A walkway the design has: its number and where it runs; a press opens its own sheet (`K02`). */
function ListedRow({ walk, facts }: { walk: WalkListed; facts: WalksFacts }) {
  const own = facts.words.steel.walks;
  const title = own.one.title(walk.number);
  return (
    <li className="hg-walks-offer">
      <Pressable
        className="hg-walks-listed"
        accessibilityLabel={title}
        onPress={() => facts.walks.moves.pick(walk.id)}
      >
        <ShellGlyph name="walkway" size="md" tone="current" />
        <span className="hg-walks-offer-said">
          <b>{title}</b>
          <span className="hg-panels-line">{own.one.where(walk.kind, walk.where)}</span>
        </span>
        <ShellGlyph name="chevron-right" size="md" tone="current" />
      </Pressable>
    </li>
  );
}

function OffersSheet({ offers, ...facts }: WalksFacts & { offers: WalksOffersView }) {
  const { walks, words, footRef } = facts;
  const own = words.steel.walks;
  const format = useFormat();
  const ticked = offers.offers.filter((offer) => offer.ticked).length;
  const wayIn = offers.offers.some((offer) => offer.why === 'way_in');
  const title = own.title(offers.look, offers.walks.length > 0);
  const reach = format.steelLength(offers.reachM, facts.units);
  const raised = offers.raised;
  const warn = offers.look === 'sheet' || offers.look === 'tiles' || offers.look === 'fragile';
  return (
    <section
      ref={footRef}
      className="hg-studio-glass hg-panels-card hg-steel-sheet hg-walks-sheet"
      data-part="steel-walks"
      aria-label={title}
    >
      <div className="hg-panels-page">
        <div className="hg-panels-head">
          <span className="hg-panels-names">
            <span className="hg-panels-title">{title}</span>
            {offers.none ? null : (
              <span className="hg-panels-line">{own.paths(offers.offers.length, wayIn)}</span>
            )}
          </span>
          <IconButton label={words.closeCard} variant="ghost" onClick={walks.moves.close}>
            <ShellGlyph name="close" size="md" />
          </IconButton>
        </div>
        <div className="hg-walks-scroll">
          {offers.walks.length === 0 ? null : (
            <ul className="hg-walks-offers">
              {offers.walks.map((walk) => (
                <ListedRow key={walk.id} walk={walk} facts={facts} />
              ))}
            </ul>
          )}
          <UseAsk offers={offers} facts={facts} />
          {offers.none ? <p className="hg-panels-line">{own.none}</p> : null}
          <ul className="hg-walks-offers">
            {offers.offers.map((offer) => (
              <OfferRow key={offer.key} offer={offer} facts={facts} />
            ))}
            {raised === null ? null : (
              <>
                <li className="hg-walks-offer">
                  <ShellGlyph name="rail" size="md" tone="current" />
                  <span className="hg-walks-offer-said">
                    <b>{own.rails}</b>
                    <span className="hg-panels-line">{own.railsWhat}</span>
                  </span>
                  <Checkbox
                    checked={raised.rails}
                    ariaLabel={own.rails}
                    onChange={walks.moves.raisedRails}
                  />
                </li>
                <li className="hg-walks-offer">
                  <ShellGlyph name="steps" size="md" tone="current" />
                  <span className="hg-walks-offer-said">
                    <b>{own.up(raised.up === 'stairs')}</b>
                    <span className="hg-panels-line">{own.upWhy(raised.up === 'stairs')}</span>
                  </span>
                  <Checkbox
                    checked={raised.up === 'stairs'}
                    ariaLabel={own.up(true)}
                    onChange={(stairs) => walks.moves.raisedUp(stairs ? 'stairs' : 'ladder')}
                  />
                </li>
              </>
            )}
          </ul>
          <p className="hg-walks-note" data-warn={warn}>
            {warn ? <ShellGlyph name="alert-triangle" size="sm" tone="current" /> : null}
            <span>
              {own.note(offers.look, { inFirst: offers.inFirst, panels: offers.panels, reach })}
            </span>
          </p>
          {offers.noRule ? <p className="hg-walks-note">{own.noRule}</p> : null}
        </div>
        <div className="hg-panels-foot">
          {offers.first ? (
            <Button variant="ghost" size="md" onClick={walks.moves.notNow}>
              {own.notNow}
            </Button>
          ) : (
            <Button variant="ghost" size="md" onClick={walks.moves.draw}>
              {own.draw}
            </Button>
          )}
          <span className="hg-panels-acts">
            {/* With nothing left to offer, the walkways laid stand listed: Done closes the list. */}
            {offers.none && offers.walks.length > 0 ? (
              <Button variant="primary" size="md" onClick={walks.moves.close}>
                {words.steel.done}
              </Button>
            ) : (
              <Button
                variant="primary"
                size="md"
                disabled={ticked === 0 || offers.refreshing}
                aria-busy={offers.refreshing}
                onClick={walks.moves.addTicked}
              >
                {own.add(ticked, offers.look)}
              </Button>
            )}
          </span>
        </div>
      </div>
    </section>
  );
}
