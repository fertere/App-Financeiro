import { describe, expect, it } from 'vitest';
import { sampleData } from '../sample/sample';
import { autoBackupDay, autoBackupName, backupsToPrune, needsAutoBackup, quickHash } from './backups';
import { hashPin, legacyHash, shouldRelock, validPin, verifyPin } from './lock';
import { DEFAULT_REMINDERS, planReminders } from './reminders';
import { monthSummary, summaryNotification } from './summary';
import type { Expense } from './types';

const exp = (id: string, date: string, amount: number, category: string): Expense => ({ id, date, amount, category });

describe('resumo do mês', () => {
  it('destaca categorias bem acima/abaixo da média dos 3 meses anteriores', () => {
    const d = sampleData();
    d.expenses = [
      ...['2027-01', '2027-02', '2027-03'].flatMap((m, i) => [exp(`t${i}`, `${m}-05`, 200, 'Transporte'), exp(`l${i}`, `${m}-06`, 300, 'Lazer'), exp(`a${i}`, `${m}-07`, 100, 'Alimentação')]),
      exp('t4', '2027-04-05', 260, 'Transporte'), // +30%, +60
      exp('l4', '2027-04-06', 150, 'Lazer'), // −50%, −150
      exp('a4', '2027-04-07', 120, 'Alimentação'), // +20%: não destaca
      exp('c4', '2027-04-08', 80, 'Compras'), // categoria nova
    ];
    const s = monthSummary(d, '2027-04');
    const kinds = s.highlights.map((h) => [h.kind, h.category]);
    expect(kinds).toContainEqual(['categoryUp', 'Transporte']);
    expect(kinds).toContainEqual(['categoryDown', 'Lazer']);
    expect(kinds).toContainEqual(['newCategory', 'Compras']);
    expect(kinds).not.toContainEqual(['categoryUp', 'Alimentação']);
    expect(s.highlights.find((h) => h.category === 'Transporte')!.text.replace(/\s/g, ' ')).toBe('Gastou 30% a mais em Transporte (R$ 260,00 × média de R$ 200,00).');
    expect(s.variable).toBe(610);
    expect(s.closed).toBe(false);
  });
  it('sem histórico não compara; fechado compara sobra com o previsto', () => {
    const d = sampleData();
    d.expenses = [exp('x', '2027-02-03', 100, 'Lazer')];
    d.closings = [{ month: '2027-02', incomeRealized: 3000, fixedRealized: {}, savedBalance: 0, note: '', closedAt: 'x' }];
    const s = monthSummary(d, '2027-02');
    expect(s.highlights[0].kind).toBe('surplusVsPlan');
    expect(s.highlights.some((h) => h.kind === 'categoryUp' || h.kind === 'newCategory')).toBe(false);
    const n = summaryNotification(s);
    expect(n.title).toBe('Resumo de Fev/27');
    expect(n.body.length).toBeGreaterThan(10);
  });
});

describe('lembretes', () => {
  it('agenda fechar o mês, resumo e véspera das parcelas, só no futuro', () => {
    const d = sampleData();
    d.debts[0].paid[0] = true;
    const r = planReminders(d, '2027-01-20', '10:00', DEFAULT_REMINDERS, 2);
    expect(r.map((x) => [x.at, x.title])).toEqual([
      ['2027-02-01T09:00', 'Fechar Jan/27'],
      ['2027-02-01T09:05', 'Resumo de Jan/27'],
      ['2027-02-09T09:00', 'Dívida parcelada: parcela vence amanhã'],
      ['2027-03-01T09:00', 'Fechar Fev/27'],
      ['2027-03-01T09:05', 'Resumo de Fev/27'],
      ['2027-03-09T09:00', 'Dívida parcelada: parcela vence amanhã'],
    ]);
    expect(new Set(r.map((x) => x.id)).size).toBe(r.length);
    expect(r[0].route).toBe('#/mes/2027-01');
  });
  it('respeita mês fechado, preferências e vencimento no próprio dia', () => {
    const d = sampleData();
    d.closings = [{ month: '2027-01', incomeRealized: 0, fixedRealized: {}, savedBalance: 0, note: '', closedAt: 'x' }];
    const r = planReminders(d, '2027-01-09', '12:00', { ...DEFAULT_REMINDERS, summary: false }, 1);
    expect(r.map((x) => x.title)).toEqual(['Dívida parcelada: parcela vence hoje', 'Dívida parcelada: parcela vence amanhã']);
    expect(planReminders(d, '2027-01-09', '12:00', { closeMonth: false, installments: false, summary: false, hour: 9 })).toEqual([]);
  });
});

describe('backup automático', () => {
  it('nomeia, reconhece e faz rodízio só dos automáticos', () => {
    expect(autoBackupName('2027-02-01')).toBe('financas-auto-2027-02-01.json');
    expect(autoBackupDay('financas-auto-2027-02-01.json')).toBe('2027-02-01');
    expect(autoBackupDay('financas-backup-2027-02-01.json')).toBeNull();
    const names = ['outro.json', ...Array.from({ length: 9 }, (_, i) => autoBackupName(`2027-02-0${i + 1}`))];
    expect(backupsToPrune(names, 7)).toEqual(['financas-auto-2027-02-02.json', 'financas-auto-2027-02-01.json']);
  });
  it('só grava quando os dados mudam', () => {
    const h = quickHash('{"a":1}');
    expect(h).toBe(quickHash('{"a":1}'));
    expect(h).not.toBe(quickHash('{"a":2}'));
    expect(needsAutoBackup(null, h)).toBe(true);
    expect(needsAutoBackup(h, h)).toBe(false);
  });
});

describe('bloqueio', () => {
  it('valida PIN, gera hash com sal e decide quando bloquear de novo', async () => {
    expect(validPin('1234')).toBe(true);
    expect(validPin('12a4')).toBe(false);
    expect(validPin('123')).toBe(false);
    const a = await hashPin('1234', 's1', 1000);
    expect(a).toMatch(/^pbkdf2\$1000\$[0-9a-f]{64}$/);
    expect(a).toBe(await hashPin('1234', 's1', 1000));
    expect(a).not.toBe(await hashPin('1234', 's2', 1000));
    expect(await verifyPin('1234', 's1', a)).toEqual({ ok: true });
    expect((await verifyPin('9999', 's1', a)).ok).toBe(false);
    // Hash legado (v1.5 a v1.7): confere e devolve o hash novo para regravar.
    const legacy = await legacyHash('1234', 's1');
    const v = await verifyPin('1234', 's1', legacy);
    expect(v.ok).toBe(true);
    expect(v.upgraded).toMatch(/^pbkdf2\$/);
    expect((await verifyPin('0000', 's1', legacy)).ok).toBe(false);
    expect(shouldRelock(null, 1e6)).toBe(false);
    expect(shouldRelock(0, 30_000)).toBe(false);
    expect(shouldRelock(0, 61_000)).toBe(true);
  });
});
