'use client';
import type {
  PriceBookActiveWire,
  PriceBookPublish,
  PriceBookRateWrite,
  PriceBookVersionHeadWire,
} from '@heliogrid/contracts';
import {
  isOfferedRateBasis,
  type OfferedRateBasis,
  PRICE_BOOK_RATE_BASES_OFFERED,
  type PriceBookRateBasis,
  percentWireOf,
} from '@heliogrid/domain';
import { useRef, useState } from 'react';
import type { Action } from './action';
import { usePublishPriceBookVersion } from './use-price-book';

/** One rate being written: its name as the company writes it, how it is charged, and its amount. */
export interface DraftRate {
  readonly key: string;
  readonly name: string;
  /** Any basis a stored rate has; the sheet sets only one the picker offers. */
  readonly basis: PriceBookRateBasis;
  readonly amount: string;
  /** The version in force's amount for this rate; `null` for a rate added here. */
  readonly was: string | null;
}

/** The rate the sheet edits: a copy, so *Cancel* leaves the draft as it was. */
export interface EditedRate {
  readonly rate: DraftRate;
  /** Added from *Add a rate*: not in the list until *Done*. */
  readonly added: boolean;
  /** No name yet: *Done* waits for one. */
  readonly nameless: boolean;
}

export interface PriceBookDraft {
  readonly open: boolean;
  /** The version this one starts from; `null` before the first. */
  readonly from: number | null;
  readonly margin: string;
  readonly note: string;
  readonly rows: readonly DraftRate[];
  readonly editing: EditedRate | null;
  /**
   * The draft cannot be sent: a rate without a name or an amount, a rate whose basis a publish does
   * not take yet, or no note.
   */
  readonly incomplete: boolean;
  /** Everything else is ready and only *What changed* is empty — the editor says so. */
  readonly noteMissing: boolean;
  readonly publishing: Action<PriceBookPublish, PriceBookVersionHeadWire>;
  start(active: PriceBookActiveWire): void;
  close(): void;
  setMargin(margin: string): void;
  setNote(note: string): void;
  setAmount(key: string, amount: string): void;
  /** Opens the rate sheet on a rate of the list. */
  edit(key: string): void;
  /** Opens the rate sheet on a new rate. */
  addRate(): void;
  setEditName(name: string): void;
  setEditBasis(basis: OfferedRateBasis): void;
  /** Keeps the sheet's edits; waits while the rate has no name. */
  doneEdit(): void;
  cancelEdit(): void;
  removeEdited(): void;
  /** The new version's number once it is in force; `null` when it did not land or is incomplete. */
  publish(): Promise<number | null>;
}

const named = (rate: DraftRate) => rate.name.trim() !== '';

/**
 * The new price-book version's draft (`M01-48`): it starts as a copy of the version in force,
 * every rate named once in the language the company chooses, and publishes as the whole set —
 * never an edit of the one before.
 */
export function usePriceBookDraft(): PriceBookDraft {
  const [open, setOpen] = useState(false);
  const publishing = usePublishPriceBookVersion(() => setOpen(false));
  const [from, setFrom] = useState<number | null>(null);
  const [margin, setMargin] = useState('');
  const [note, setNote] = useState('');
  const [rows, setRows] = useState<readonly DraftRate[]>([]);
  const [edited, setEdited] = useState<{ rate: DraftRate; added: boolean } | null>(null);
  const next = useRef(0);
  const keyOf = () => {
    next.current += 1;
    return `rate-${next.current}`;
  };
  const change = (key: string, patch: (rate: DraftRate) => DraftRate) =>
    setRows((now) => now.map((rate) => (rate.key === key ? patch(rate) : rate)));
  const patchEdited = (patch: (rate: DraftRate) => DraftRate) =>
    setEdited((now) => (now === null ? now : { ...now, rate: patch(now.rate) }));

  const rates = wireRatesOf(rows);
  const ratesReady =
    margin.trim() !== '' &&
    rates !== null &&
    rows.every((rate) => named(rate) && rate.amount.trim() !== '');
  const incomplete = note.trim() === '' || !ratesReady;

  return {
    open,
    from,
    margin,
    note,
    rows,
    editing: edited === null ? null : { ...edited, nameless: !named(edited.rate) },
    incomplete,
    noteMissing: ratesReady && note.trim() === '',
    publishing,
    start(active) {
      setFrom(active.version?.number ?? null);
      setMargin(active.defaultMarginPct);
      setNote('');
      setEdited(null);
      setRows(
        active.rates.map((rate) => ({
          key: keyOf(),
          name: rate.name,
          basis: rate.basis,
          amount: rate.amount,
          was: rate.amount,
        })),
      );
      setOpen(true);
    },
    close: () => setOpen(false),
    setMargin,
    setNote,
    setAmount: (key, amount) => change(key, (rate) => ({ ...rate, amount })),
    edit(key) {
      const rate = rows.find((each) => each.key === key);
      if (rate !== undefined) setEdited({ rate, added: false });
    },
    addRate: () =>
      setEdited({
        rate: {
          key: keyOf(),
          name: '',
          basis: PRICE_BOOK_RATE_BASES_OFFERED[0],
          amount: '',
          was: null,
        },
        added: true,
      }),
    setEditName: (name) => patchEdited((rate) => ({ ...rate, name })),
    setEditBasis: (basis) => patchEdited((rate) => ({ ...rate, basis })),
    doneEdit() {
      if (edited === null || !named(edited.rate)) return;
      const { rate, added } = edited;
      setRows((now) =>
        added ? [...now, rate] : now.map((each) => (each.key === rate.key ? rate : each)),
      );
      setEdited(null);
    },
    cancelEdit: () => setEdited(null),
    removeEdited() {
      if (edited === null) return;
      const { key } = edited.rate;
      setRows((now) => now.filter((rate) => rate.key !== key));
      setEdited(null);
    },
    async publish() {
      if (incomplete || rates === null) return null;
      const body: PriceBookPublish = {
        note: note.trim(),
        defaultMarginPct: percentWireOf(margin),
        rates,
      };
      /* The number the server gave the version this publish put in force. */
      const answer = await publishing.run(body);
      return answer.kind === 'done' ? answer.output.number : null;
    },
  };
}

/**
 * The rates as a publish takes them, each name and amount trimmed; `null` while a rate holds a basis
 * that is read but not offered yet, which a publish refuses.
 */
function wireRatesOf(rows: readonly DraftRate[]): PriceBookRateWrite[] | null {
  const rates: PriceBookRateWrite[] = [];
  for (const rate of rows) {
    if (!isOfferedRateBasis(rate.basis)) return null;
    rates.push({ name: rate.name.trim(), basis: rate.basis, amount: rate.amount.trim() });
  }
  return rates;
}
