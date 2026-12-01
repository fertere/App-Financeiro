// Lançar por texto: "uber 25 ontem", "mercado 132,90 #casa", "barbeiro 40 12/02". Função pura, offline.
import { categorize } from './importer';
import { fold, parseTags } from './search';
import type { CategoryRule, DateKey } from './types';

export interface ParsedEntry {
  amount: number | null;
  note: string;
  category: string | null;
  date: DateKey;
  tags: string[];
}

function shift(d: DateKey, days: number): DateKey {
  const [y, m, dd] = d.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, dd + days)).toISOString().slice(0, 10);
}

export function parseEntryText(text: string, today: DateKey, categories: string[], rules: CategoryRule[]): ParsedEntry {
  let rest = ` ${text.trim()} `;
  const take = (re: RegExp) => {
    const m = re.exec(rest);
    if (m) rest = rest.replace(m[0], ' ');
    return m;
  };

  const tags = parseTags((rest.match(/#[\p{L}\d_-]+/gu) ?? []).join(' '));
  rest = rest.replace(/#[\p{L}\d_-]+/gu, ' ');

  let date = today;
  const rel = take(/\s(hoje|ontem|anteontem)\s/i);
  if (rel) date = shift(today, { hoje: 0, ontem: -1, anteontem: -2 }[rel[1].toLowerCase() as 'hoje']);
  const dm = take(/\s(?:dia\s+)?(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\s/);
  if (dm) {
    const y = dm[3] ? (dm[3].length === 2 ? `20${dm[3]}` : dm[3]) : today.slice(0, 4);
    let d = `${y}-${dm[2].padStart(2, '0')}-${dm[1].padStart(2, '0')}`;
    if (!dm[3] && d > today) d = `${Number(y) - 1}${d.slice(4)}`; // "28/12" em janeiro = ano passado
    date = d;
  }

  const am = take(/\s(?:r\$\s*)?(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:[.,]\d{1,2})?)\s*(?:reais|r\$)?\s/i);
  let amount: number | null = null;
  if (am) {
    const raw = am[1];
    amount = Number(raw.includes(',') ? raw.replace(/\./g, '').replace(',', '.') : raw);
  }

  const note = rest.replace(/\s+/g, ' ').trim();
  // Categoria: nome de categoria citado no texto; senão, as regras de palavra-chave.
  const f = ` ${fold(note)} `;
  let category = categories.find((c) => f.includes(` ${fold(c)} `) || fold(note) === fold(c)) ?? null;
  if (!category && note) {
    const r = categorize(note, rules, '');
    category = r.category && categories.includes(r.category) ? r.category : null;
  }
  return { amount: amount && amount > 0 ? Math.round(amount * 100) / 100 : null, note: note ? note[0].toUpperCase() + note.slice(1) : '', category, date, tags };
}
