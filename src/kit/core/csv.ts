/**
 * From a spreadsheet to cards: reads CSV text and shapes each row by the
 * game's declared fields. Used by `npm run data:import`.
 */
import type { Fields } from './define.ts';

/** Parses CSV (RFC 4180: quoted cells, doubled quotes, line breaks inside quotes). */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  const source = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < source.length; i++) {
    const ch = source[i]!;
    if (quoted) {
      if (ch === '"' && source[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && source[i + 1] === '\n') i++;
      row.push(cell);
      cell = '';
      rows.push(row);
      row = [];
    } else cell += ch;
  }
  if (cell !== '' || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((cells) => cells.some((value) => value.trim() !== ''));
}

const YES = new Set(['true', 'yes', 'y', '1', 'x']);

/**
 * Turns rows (the first one names the fields) into cards. An empty cell leaves
 * the field out; lists are separated by `;`; `<br>` in a text is a line break.
 * Columns the game does not declare are reported and skipped. The result still
 * has to pass the data check.
 */
export function rowsToCards(fields: Fields, rows: readonly (readonly string[])[]): { cards: Record<string, unknown>[]; problems: string[] } {
  const problems: string[] = [];
  const header = (rows[0] ?? []).map((name) => name.trim());
  for (const name of header) {
    if (name !== '' && !fields[name]) problems.push(`column "${name}" is not a field of the game; skipped`);
  }
  const cards = rows.slice(1).map((cells) => {
    const card: Record<string, unknown> = {};
    // Keys in the order the game declares them, whatever the column order.
    for (const [key, def] of Object.entries(fields)) {
      const column = header.indexOf(key);
      const raw = column >= 0 ? (cells[column] ?? '').trim() : '';
      if (def.kind === 'manyOf') {
        const values = raw.split(';').map((value) => value.trim()).filter(Boolean);
        if (values.length > 0 || !def.optional) card[key] = values;
      } else if (raw === '') {
        continue;
      } else if (def.kind === 'number') {
        const value = Number(raw.replace(',', '.'));
        card[key] = Number.isFinite(value) ? value : raw;
      } else if (def.kind === 'flag') {
        if (YES.has(raw.toLowerCase())) card[key] = true;
      } else if (def.kind === 'text') {
        card[key] = raw.replace(/<br\s*\/?>/gi, '\n').replace(/\r\n?/g, '\n');
      } else {
        card[key] = raw;
      }
    }
    return card;
  });
  return { cards, problems };
}
