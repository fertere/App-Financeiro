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

/**
 * Texto compartilhado de outro app (notificação ou comprovante do banco, mensagem):
 * "Compra aprovada no cartão final 1234: R$ 25,90 em UBER *TRIP em 02/12 às 14:32".
 * Prefere o valor com "R$", a data dd/mm e o estabelecimento depois de " em "/" no "/" na ".
 * O resultado cai na folha de lançamento para o usuário conferir antes de salvar.
 */
export function parseSharedText(text: string, today: DateKey, categories: string[], rules: CategoryRule[]): ParsedEntry {
  const flat = ` ${text.replace(/\s+/g, ' ').trim()} `;
  const money = /r\$\s*(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:,\d{1,2})?)/i.exec(flat);
  const amountTxt = money ? money[1] : null;
  // Estabelecimento: depois de "em/no/na/estabelecimento", até data, hora, valor ou pontuação.
  const after = money ? flat.slice(money.index + money[0].length) : flat;
  const place = /\s(?:em|no|na|estabelecimento:?)\s+([^,;.\n]+?)(?=\s(?:em|dia|às|as)\s+\d|\s\d{1,2}\/\d{1,2}|\s\d{1,2}:\d{2}|[,;.]|\s*$)/i.exec(after);
  const date = /\s(\d{1,2}\/\d{1,2}(?:\/\d{2,4})?)\s/.exec(flat)?.[1];
  const merchant = place?.[1]?.trim() ?? '';
  const synthetic = [merchant || cleanup(flat), amountTxt, date].filter(Boolean).join(' ');
  return parseEntryText(synthetic, today, categories, rules);
}

function cleanup(t: string): string {
  return t
    .replace(/r\$\s*[\d.,]+/gi, ' ')
    .replace(/\b(compra|aprovada|realizada|pagamento|pix|enviado|cart[aã]o|cr[eé]dito|d[eé]bito|final\s*\d+|valor|de|no|na|em|às|as|\d{1,2}:\d{2}|\d{1,2}\/\d{1,2}(\/\d{2,4})?)\b/gi, ' ')
    .replace(/[^\p{L}\d* ]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
