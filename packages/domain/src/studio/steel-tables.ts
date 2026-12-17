import type { StudioDocument } from './document';
import { tableFrontOf } from './panel-holds';
import { panelSizeOf } from './panel-rows';
import type { PanelKind, PanelRow } from './panels';
import type { StudioSteel } from './steel';

/**
 * The steel's tables (`T-M05-005`): each row with steel is a table, but two rows that stand as one table
 * of two ways (`tableFrontOf`) are one, the row in front leading. The maker makes them in the order of
 * `steel.rows`, and a row's number — as All steel, the notes, the leg plan, a row's sheets and the
 * question before its steel is lost all say it — is its table's place among them, from 1.
 */

/** The rows that stand behind another in one table of two ways, by the row they stand behind. */
function behindOf(rows: readonly PanelRow[], kinds: readonly PanelKind[]): Map<string, PanelRow> {
  const among = { kinds, among: rows };
  const behind = new Map<string, PanelRow>();
  for (const row of rows) {
    const front = row.form === 'row' ? tableFrontOf(row, among) : undefined;
    if (front?.form === 'row' && !behind.has(front.id)) behind.set(front.id, row);
  }
  return behind;
}

export interface SteelTables {
  /**
   * Each table by its leading row's id, in the order the maker makes them: a row whose panel, panel
   * kind, roof or frame is gone is passed by, as the maker passes it.
   */
  readonly leads: readonly string[];
  /** The row behind a leading row, in a table of two ways. */
  readonly behind: ReadonlyMap<string, PanelRow>;
  /** The leading row of each row behind another. */
  readonly leadOf: ReadonlyMap<string, string>;
}

/** The steel's tables, in the order the maker makes them. */
export function steelTablesOf(document: StudioDocument, steel: StudioSteel): SteelTables {
  const rows = document.panels?.rows ?? [];
  const kinds = document.panels?.kinds ?? [];
  const own = new Map(steel.rows.map((row) => [row.row, row]));
  const behind = behindOf(
    rows.filter((row) => own.has(row.id)),
    kinds,
  );
  const leadOf = new Map([...behind].map(([lead, back]) => [back.id, lead]));
  const byId = new Map(rows.map((row) => [row.id, row]));
  const frames = new Set(steel.frames.map((frame) => frame.id));
  const roofs = new Set(document.roofs.map((roof) => roof.id));
  /** A table the maker makes: its row with its panel, its roof and its frame. */
  const made = (id: string) => {
    const row = byId.get(id);
    const frame = own.get(id)?.frame;
    const kind = kinds.find((each) => each.id === row?.kind);
    if (row === undefined || frame === undefined || kind === undefined) return false;
    return frames.has(frame) && roofs.has(row.on) && panelSizeOf(kind.spec, row.way) !== null;
  };
  const leads = [...new Set(steel.rows.map((row) => leadOf.get(row.row) ?? row.row))];
  return { leads: leads.filter(made), behind, leadOf };
}

/** A row's number among the steel's tables, from 1; `null` where it stands in none. */
export function steelRowNumberOf(tables: SteelTables, row: string): number | null {
  const at = tables.leads.indexOf(tables.leadOf.get(row) ?? row);
  return at < 0 ? null : at + 1;
}
