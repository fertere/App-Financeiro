// Plano de lembretes locais (notificações agendadas no aparelho). Função pura: a interface só agenda.
import { installmentDueDate } from './insights';
import { formatBRL } from './money';
import { addMonths, monthLabel, monthOf } from './months';
import { monthSummary, summaryNotification } from './summary';
import type { AppData, DateKey } from './types';

export interface ReminderPrefs {
  closeMonth: boolean;
  installments: boolean;
  summary: boolean;
  /** Hora do aviso (0–23). */
  hour: number;
}

export const DEFAULT_REMINDERS: ReminderPrefs = { closeMonth: true, installments: true, summary: true, hour: 9 };

export interface PlannedReminder {
  /** id numérico estável (o Android exige inteiro 32 bits). */
  id: number;
  /** Data e hora locais 'AAAA-MM-DDTHH:mm'. */
  at: string;
  title: string;
  body: string;
  /** Rota a abrir ao tocar. */
  route: string;
}

const hh = (h: number) => String(Math.min(23, Math.max(0, h))).padStart(2, '0');

function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
  return Math.abs(h) % 1_000_000_000;
}

/**
 * Lembretes dos próximos `months` meses a partir de `today`:
 * - dia 1º: fechar o mês anterior (se ainda não fechado);
 * - dia 1º (logo depois): resumo do mês anterior com destaques;
 * - véspera do vencimento de cada parcela não paga (e no próprio dia, se a véspera já passou).
 * Só lembretes no futuro. Reagendar substitui tudo (ids estáveis).
 */
export function planReminders(data: AppData, today: DateKey, nowHHmm: string, p: ReminderPrefs = DEFAULT_REMINDERS, months = 3): PlannedReminder[] {
  const out: PlannedReminder[] = [];
  const nowStamp = `${today}T${nowHHmm}`;
  const cur = monthOf(today);
  const closed = new Set(data.closings.map((c) => c.month));
  const future = (at: string) => at > nowStamp;

  for (let i = 1; i <= months; i++) {
    const m = addMonths(cur, i);
    const prev = addMonths(m, -1);
    if (p.closeMonth && !closed.has(prev)) {
      const at = `${m}-01T${hh(p.hour)}:00`;
      if (future(at)) out.push({ id: hash(`close-${prev}`), at, title: `Fechar ${monthLabel(prev)}`, body: 'Informe o realizado e o saldo guardado para ver o previsto × realizado.', route: `#/mes/${prev}` });
    }
    if (p.summary) {
      const at = `${m}-01T${hh(p.hour)}:05`;
      // O resumo do mês atual só é conhecido no fim dele; o texto é recalculado a cada abertura do app.
      if (future(at)) out.push({ id: hash(`summary-${prev}`), at, ...summaryNotification(monthSummary(data, prev)), route: `#/resumo/${prev}` });
    }
  }

  if (p.installments) {
    const until = `${addMonths(cur, months)}-31`;
    for (const d of data.debts) {
      for (let i = 0; i < d.count; i++) {
        if (d.paid[i]) continue;
        const due = installmentDueDate(d.startMonth, i, d.dueDay);
        if (due > until) break;
        const [y, mo, dd] = due.split('-').map(Number);
        const eve = new Date(Date.UTC(y, mo - 1, dd - 1)).toISOString().slice(0, 10);
        const body = `Parcela ${i + 1}/${d.count} de ${formatBRL(d.installment)} vence ${due.split('-').reverse().slice(0, 2).join('/')}.`;
        const atEve = `${eve}T${hh(p.hour)}:00`;
        const atDay = `${due}T${hh(p.hour)}:00`;
        const at = future(atEve) ? atEve : future(atDay) ? atDay : null;
        if (at) out.push({ id: hash(`debt-${d.id}-${i}`), at, title: `${d.name}: parcela ${at === atEve ? 'vence amanhã' : 'vence hoje'}`, body, route: '#/agenda' });
      }
    }
  }
  return out.sort((a, b) => a.at.localeCompare(b.at));
}
