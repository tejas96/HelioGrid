'use client';
import type { StudioScreen } from '@heliogrid/data/react';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import { Button, IconButton, ShellGlyph } from '@heliogrid/ui';
import { type Ref, useState } from 'react';
import { AddItemPanel } from '../../catalog-settings';
import { StudioPanelPicker } from './StudioPanelPicker';

/** Nothing to lay: the company's catalog holds no panel yet, and the way to add the first. */
function EmptyCatalog({
  words,
  footRef,
  onClose,
  onAdd,
}: {
  words: StudioCanvasWords;
  footRef: Ref<HTMLElement> | null;
  onClose: () => void;
  onAdd: (() => void) | null;
}) {
  return (
    <section
      ref={footRef}
      className="hg-studio-glass hg-panels-card"
      data-part="empty"
      aria-label={words.panel.empty}
    >
      <div className="hg-panels-head">
        <span className="hg-panels-names">
          <span className="hg-panels-title">{words.panel.empty}</span>
          <span className="hg-panels-line">{words.panel.emptyWhy}</span>
        </span>
        <IconButton label={words.closeCard} variant="ghost" onClick={onClose}>
          <ShellGlyph name="close" size="md" />
        </IconButton>
      </div>
      {onAdd === null ? null : (
        <div className="hg-panels-foot">
          <span className="hg-panels-acts">
            <Button
              variant="primary"
              size="md"
              icon={<ShellGlyph name="plus" size="sm" />}
              onClick={onAdd}
            >
              {words.panel.addOwn(false)}
            </Button>
          </span>
        </div>
      )}
    </section>
  );
}

/**
 * What stands open at the foot of the Panels step (`T-M05-004`), one part at a time; `null` with none,
 * where its pill stands. *Add your own panel* opens the catalog's own form over it, and the panel it
 * saves is picked on the shelf.
 */
export function StudioPanelsFoot({
  studio,
  words,
  phone,
  footRef,
}: {
  studio: Pick<StudioScreen, 'panels' | 'units'>;
  words: StudioCanvasWords;
  phone: boolean;
  footRef: Ref<HTMLElement> | null;
}) {
  const [adding, setAdding] = useState(false);
  const { here, picker, moves, rights } = studio.panels;
  if (!here || picker === null) return null;
  const add = rights.adds ? () => setAdding(true) : null;
  const empty = picker.whole === 0 && picker.cards.length === 0;
  return (
    <>
      {empty ? (
        <EmptyCatalog words={words} footRef={footRef} onClose={moves.close} onAdd={add} />
      ) : (
        <StudioPanelPicker
          picker={picker}
          moves={moves}
          words={words.panel}
          close={words.closeCard}
          phone={phone}
          units={studio.units}
          onAdd={add}
          footRef={footRef}
        />
      )}
      {adding ? (
        <AddItemPanel
          kind="panel"
          caller="picker"
          priced={rights.prices}
          onClose={() => setAdding(false)}
          onAdded={(item) => {
            setAdding(false);
            moves.panelAdded(item.id);
          }}
          onSpreadsheet={() => setAdding(false)}
        />
      ) : null}
    </>
  );
}
