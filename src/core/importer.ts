// Importação de extrato (OFX ou CSV) com categorização por palavras-chave. Funções puras.
// As palavras-chave padrão são DADOS (/rules/category-keywords.json); as do usuário ficam em
// settings.categoryRules e têm prioridade. Uma regra nova = uma entrada nova.
import defaultRules from '../rules/category-keywords.json';
import { quickHash } from './backups';
import { round2 } from './money';
import { fold } from './search';
import type { CategoryRule, DateKey, Expense } from './types';

export const DEFAULT_CATEGORY_RULES = defaultRules as CategoryRule[];

export interface StatementRow {
  date: DateKey;
  /** Negativo = saída (débito); positivo = entrada. */
  amount: number;
  description: string;
  /** Id do banco (FITID do OFX), quando existe. */
  fitid?: string;
}

// ---------- Números e datas ----------

/** "1.234,56", "-1234.56", "R$ 12,30", "(12,30)" → número. */
export function parseAmount(s: string): number | null {
  let t = s.trim().replace(/R\$|\s/g, '');
  if (!t) return null;
  let neg = false;
  if (/^\(.*\)$/.test(t)) {
    neg = true;
    t = t.slice(1, -1);
  }
  if (t.endsWith('-')) {
    neg = true;
    t = t.slice(0, -1);
  }
  const lastComma = t.lastIndexOf(',');
  const lastDot = t.lastIndexOf('.');
  if (lastComma > lastDot) t = t.replace(/\./g, '').replace(',', '.');
  else t = t.replace(/,/g, '');
  const n = Number(t);
  if (!Number.isFinite(n)) return null;
  return round2(neg ? -Math.abs(n) : n);
}

/** "31/01/2027", "31/01/27", "2027-01-31", "20270131" → '2027-01-31'. */
export function parseDate(s: string): DateKey | null {
  const t = s.trim();
  let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(t);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/.exec(t);
  if (m) {
    const y = m[3].length === 2 ? `20${m[3]}` : m[3];
    return `${y}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  }
  m = /^(\d{4})(\d{2})(\d{2})/.exec(t);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  return null;
}

// ---------- OFX ----------

function tag(block: string, name: string): string | undefined {
  const m = new RegExp(`<${name}>([^<\\r\\n]*)`, 'i').exec(block);
  return m ? m[1].trim() : undefined;
}

/** Lê as transações de um OFX (SGML 1.x ou XML 2.x). */
export function parseOFX(text: string): StatementRow[] {
  const rows: StatementRow[] = [];
  const blocks = text.split(/<STMTTRN>/i).slice(1);
  for (const raw of blocks) {
    const b = raw.split(/<\/STMTTRN>/i)[0];
    const date = parseDate(tag(b, 'DTPOSTED') ?? '');
    const amount = parseAmount(tag(b, 'TRNAMT') ?? '');
    if (!date || amount === null) continue;
    const description = [tag(b, 'NAME'), tag(b, 'MEMO')].filter(Boolean).join(' — ') || 'Sem descrição';
    rows.push({ date, amount, description, fitid: tag(b, 'FITID') });
  }
  return rows;
}

// ---------- CSV ----------

function splitCsvLine(line: string, sep: string): string[] {
  const out: string[] = [];
  let cur = '';
  let q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') {
      if (q && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else q = !q;
    } else if (c === sep && !q) {
      out.push(cur);
      cur = '';
    } else cur += c;
  }
  out.push(cur);
  return out.map((x) => x.trim());
}

const DATE_COL = /^(data|date|dt)/;
const AMOUNT_COL = /^(valor|amount|quantia|montante)/;
// Em ordem de preferência: "Descrição" ganha de "Histórico" e de "Identificador".
const DESC_COLS = [/descri/, /estabelecimento/, /title|titulo/, /memo/, /histor/, /lancamento/];

/**
 * Lê um CSV de extrato. Detecta separador (; , ou tab) e as colunas de data, descrição e valor
 * pelo cabeçalho (Nubank, Inter, Itaú, Bradesco e afins). Sem cabeçalho reconhecível: tenta pelo conteúdo.
 */
export function parseCSV(text: string): StatementRow[] {
  const lines = text.replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim());
  if (!lines.length) return [];
  const sep = [';', '\t', ','].sort((a, b) => lines[0].split(b).length - lines[0].split(a).length)[0];
  const header = splitCsvLine(lines[0], sep).map(fold);
  let di = header.findIndex((h) => DATE_COL.test(h));
  let ai = header.findIndex((h) => AMOUNT_COL.test(h));
  let ti = -1;
  for (const re of DESC_COLS) {
    ti = header.findIndex((h, i) => i !== di && i !== ai && re.test(h));
    if (ti >= 0) break;
  }
  let body = lines.slice(1);
  if (di < 0 || ai < 0) {
    // Sem cabeçalho: descobre pela 1ª linha.
    const cells = splitCsvLine(lines[0], sep);
    di = cells.findIndex((c) => parseDate(c));
    ai = cells.findIndex((c, i) => i !== di && /\d/.test(c) && parseAmount(c) !== null && !parseDate(c));
    ti = cells.findIndex((c, i) => i !== di && i !== ai && /[a-z]/i.test(c));
    body = lines;
  }
  if (di < 0 || ai < 0) return [];
  const rows: StatementRow[] = [];
  for (const l of body) {
    const c = splitCsvLine(l, sep);
    const date = parseDate(c[di] ?? '');
    const amount = parseAmount(c[ai] ?? '');
    if (!date || amount === null) continue;
    rows.push({ date, amount, description: (ti >= 0 ? c[ti] : '') || 'Sem descrição' });
  }
  return rows;
}

export function parseStatement(fileName: string, text: string): StatementRow[] {
  return /<OFX>|<STMTTRN>/i.test(text) || /\.ofx$/i.test(fileName) ? parseOFX(text) : parseCSV(text);
}

// ---------- Categorização ----------

/** Categoria pela 1ª regra cuja palavra-chave aparece na descrição (regras do usuário primeiro). */
export function categorize(description: string, userRules: CategoryRule[], fallback = 'Outros', defaults = DEFAULT_CATEGORY_RULES): { category: string; rule?: CategoryRule } {
  // Sem trim: uma palavra-chave com espaço no fim ("bar ") só casa com a palavra inteira.
  const norm = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/\s+/g, ' ');
  const d = ` ${norm(description)} `;
  for (const r of [...userRules, ...defaults]) {
    const k = norm(r.keyword);
    if (k.trim() && d.includes(k)) return { category: r.category, rule: r };
  }
  return { category: fallback };
}

/** Palavra-chave sugerida para "lembrar" a categoria escolhida: a 1ª palavra significativa. */
export function suggestKeyword(description: string): string {
  const words = fold(description)
    .replace(/[^a-z0-9 ]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !/^\d+$/.test(w) && !['pix', 'compra', 'pagamento', 'debito', 'credito', 'transferencia', 'enviado', 'recebido', 'cartao', 'para', 'com'].includes(w));
  return words[0] ?? fold(description).slice(0, 12);
}

// ---------- Prévia ----------

export interface ImportCandidate {
  key: string;
  row: StatementRow;
  category: string;
  /** Já existe (mesmo id externo, ou mesma data + valor + descrição). */
  duplicate: boolean;
  /** Sugestão de marcar: saída não duplicada. */
  selected: boolean;
}

export interface ImportPreview {
  candidates: ImportCandidate[];
  /** Entradas (créditos) do arquivo: não viram gasto; o total ajuda a conferir o fechamento. */
  creditsTotal: number;
  creditsCount: number;
}

export const externalIdOf = (r: StatementRow) => r.fitid ? `ofx:${r.fitid}` : `csv:${quickHash(`${r.date}|${r.amount}|${fold(r.description)}`)}`;

/**
 * Monta a prévia: só saídas viram gasto (num arquivo só de valores positivos, como fatura de cartão,
 * os positivos são as compras). Marca duplicados contra os gastos já lançados.
 */
export function buildPreview(rows: StatementRow[], existing: Expense[], userRules: CategoryRule[], fallback = 'Outros'): ImportPreview {
  const allPositive = rows.length > 0 && rows.every((r) => r.amount >= 0);
  const isOut = (r: StatementRow) => (allPositive ? r.amount > 0 : r.amount < 0);
  const ids = new Set(existing.map((e) => e.externalId).filter(Boolean));
  const same = new Set(existing.map((e) => `${e.date}|${round2(e.amount)}`));
  const credits = allPositive ? [] : rows.filter((r) => r.amount > 0);
  const candidates = rows.filter(isOut).map((row, i) => {
    const id = externalIdOf(row);
    const duplicate = ids.has(id) || same.has(`${row.date}|${round2(Math.abs(row.amount))}`);
    return { key: `${i}-${id}`, row, category: categorize(row.description, userRules, fallback).category, duplicate, selected: !duplicate };
  });
  return { candidates, creditsTotal: round2(credits.reduce((a, r) => a + r.amount, 0)), creditsCount: credits.length };
}

/** Converte os candidatos marcados em gastos. */
export function candidatesToExpenses(list: ImportCandidate[], makeId: () => string, now: string): Expense[] {
  return list
    .filter((c) => c.selected)
    .map((c) => ({
      id: makeId(),
      date: c.row.date,
      amount: round2(Math.abs(c.row.amount)),
      category: c.category,
      note: c.row.description.slice(0, 80),
      tags: [],
      shared: null,
      recurringId: null,
      createdAt: now,
      externalId: externalIdOf(c.row),
    }));
}
