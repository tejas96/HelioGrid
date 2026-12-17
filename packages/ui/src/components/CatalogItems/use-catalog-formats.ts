import { useMemo } from 'react';
import { useFormat } from '../MarketProvider/market-context';

/**
 * The market's number, money and percent formats as the catalog's words take them — bound once,
 * so neither app re-binds them. A percent is the market's number with the % sign, never translated.
 * Money is the plain form: its paise show whenever they are not zero (₹72.50, ₹500), so a list
 * never shows a price that is not the one in force. A column passes its other amounts as `beside`,
 * so every figure in it takes one form (₹1,500.00 over ₹72.50).
 */
export function useCatalogFormats() {
  const format = useFormat();
  return useMemo(
    () => ({
      number: (value: number) => format.number(value),
      money: (amount: string, beside?: readonly string[]) => format.moneyPlain(amount, beside),
      percent: (pct: string) => `${format.number(Number(pct))}%`,
      /** A margin keeps its tenth even when whole — the boards write *18.0%*. */
      margin: (pct: string) =>
        `${format.number(Number(pct), { minimumFractionDigits: 1, maximumFractionDigits: 2 })}%`,
      date: (value: string) => format.date(value),
      /** The calendar year a date falls in — a version list's group. */
      year: (value: string) => String(new Date(value).getFullYear()),
    }),
    [format],
  );
}
