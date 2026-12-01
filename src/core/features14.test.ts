import { describe, expect, it } from 'vitest';
import { sampleData } from '../sample/sample';
import { evaluateAlerts } from './alerts';
import { categoryBudgets } from './budget';
import { monthAgenda, monthGrid, undatedFixed } from './calendar';
import { categoriesByUse, dailyAllowance, quickPicks, yearCategoryTotals, yearSeries } from './insights';
import { closingIncome, projectMonth, realizeMonth, variableSpendByCategory } from './projection';
import { dueRecurring, recurringDate } from './recurring';
import { allTags, filterExpenses, isEmptyFilter, parseTags } from './search';
import { myShare, owedByPartner, settleAll, settlement } from './shared';
import type { Expense, RecurringExpense } from './types';

const exp = (id: string, date: string, amount: number, category: string, extra: Partial<Expense> = {}): Expense => ({ id, date, amount, category, ...extra });

describe('gasto compartilhado e acerto', () => {
  it('conta só a minha parte na sobra e calcula quem deve a quem', () => {
    const d = sampleData();
    d.expenses = [
      exp('a', '2027-02-03', 100, 'Alimentação', { shared: { paidBy: 'me', myPct: 50 } }),
      exp('b', '2027-02-04', 60, 'Alimentação', { shared: { paidBy: 'partner', myPct: 50 } }),
      exp('c', '2027-02-05', 40, 'Alimentação'),
    ];
    expect(myShare(d.expenses[0])).toBe(50);
    expect(owedByPartner(d.expenses[0])).toBe(50);
    expect(owedByPartner(d.expenses[1])).toBe(-30);
    expect(variableSpendByCategory(d, '2027-02')).toEqual({ Alimentação: 120 });
    const s = settlement(d.expenses);
    expect(s).toMatchObject({ partnerOwes: 50, iOwe: 30, net: 20 });
    expect(s.open.map((e) => e.id)).toEqual(['b', 'a']);
    const settled = settleAll(d.expenses);
    expect(settled).toHaveLength(2);
    expect(settlement(settled).net).toBe(0);
    // Acertado continua contando a minha parte na sobra.
    expect(myShare(settled[0])).toBe(50);
  });
});

describe('gastos recorrentes', () => {
  const r: RecurringExpense = { id: 'acad', amount: 99.9, category: 'Saúde e academia', note: 'Academia', day: 31, startMonth: '2027-01', generatedThrough: null };
  let n = 0;
  const id = () => `g${++n}`;

  it('limita o dia ao fim do mês', () => {
    expect(recurringDate(r, '2027-02')).toBe('2027-02-28');
    expect(recurringDate({ day: 5 }, '2027-02')).toBe('2027-02-05');
  });
  it('gera os meses devidos até hoje, uma vez só', () => {
    const run = dueRecurring([r], '2027-03-30', id, 'T');
    expect(run.expenses.map((e) => e.date)).toEqual(['2027-01-31', '2027-02-28']);
    expect(run.expenses[0]).toMatchObject({ amount: 99.9, recurringId: 'acad', note: 'Academia', createdAt: 'T' });
    expect(run.updated[0].generatedThrough).toBe('2027-02');
    const again = dueRecurring(run.updated, '2027-03-30', id);
    expect(again.expenses).toEqual([]);
    expect(again.updated).toEqual([]);
    expect(dueRecurring(run.updated, '2027-03-31', id).expenses.map((e) => e.date)).toEqual(['2027-03-31']);
  });
  it('respeita o mês final', () => {
    const run = dueRecurring([{ ...r, day: 1, endMonth: '2027-02' }], '2027-06-10', id);
    expect(run.expenses).toHaveLength(2);
  });
});

describe('busca e filtro', () => {
  const list = [
    exp('1', '2027-02-01', 25, 'Transporte', { note: 'Uber pro trabalho', createdAt: 'a' }),
    exp('2', '2027-02-01', 40, 'Cuidados pessoais', { note: 'Barbeiro', tags: ['rotina'], createdAt: 'b' }),
    exp('3', '2027-03-02', 600, 'Compras', { note: 'Fone', tags: ['rotina', 'presente'], shared: { paidBy: 'me', myPct: 50 } }),
  ];
  it('procura na nota, categoria e tags sem acento', () => {
    expect(filterExpenses(list, { text: 'uber' }).map((e) => e.id)).toEqual(['1']);
    expect(filterExpenses(list, { text: 'CUIDADOS' }).map((e) => e.id)).toEqual(['2']);
    expect(filterExpenses(list, { text: 'presente' }).map((e) => e.id)).toEqual(['3']);
    expect(filterExpenses(list, { text: 'trabálho uber' }).map((e) => e.id)).toEqual(['1']);
  });
  it('filtra por categoria, tag, faixa de valor, período e compartilhado', () => {
    expect(filterExpenses(list, { categories: ['Transporte', 'Compras'] }).map((e) => e.id)).toEqual(['3', '1']);
    expect(filterExpenses(list, { tags: ['rotina'] }).map((e) => e.id)).toEqual(['3', '2']);
    expect(filterExpenses(list, { min: 30, max: 100 }).map((e) => e.id)).toEqual(['2']);
    expect(filterExpenses(list, { from: '2027-03-01' }).map((e) => e.id)).toEqual(['3']);
    expect(filterExpenses(list, { sharedOnly: true }).map((e) => e.id)).toEqual(['3']);
    expect(isEmptyFilter({ text: ' ' })).toBe(true);
    expect(isEmptyFilter({ min: 0 })).toBe(false);
  });
  it('lista e interpreta tags', () => {
    expect(allTags(list)).toEqual(['rotina', 'presente']);
    expect(parseTags('#Viagem casa, viagem')).toEqual(['viagem', 'casa']);
  });
});

describe('orçamento por categoria', () => {
  it('marca perto (≥ 80%) e estourado, e gera alerta', () => {
    const d = sampleData();
    d.settings.variableBudgets = { Transporte: 100, Lazer: 200, Compras: 300 };
    d.expenses = [exp('a', '2027-02-02', 85, 'Transporte'), exp('b', '2027-02-03', 250, 'Lazer'), exp('c', '2027-02-03', 10, 'Compras')];
    const b = categoryBudgets(d, '2027-02');
    expect(b.map((x) => [x.category, x.state])).toEqual([['Transporte', 'near'], ['Lazer', 'over'], ['Compras', 'ok']]);
    expect(b[1]).toMatchObject({ spent: 250, left: -50, ratio: 1.25 });
    const alerts = evaluateAlerts(d, '2027-02-10').filter((a) => a.ruleId === 'budget-near');
    expect(alerts.map((a) => a.message.replace(/\s/g, ' '))).toEqual([
      'Transporte: 85% do orçado em Fev/27 (R$ 85,00 de R$ 100,00).',
      'Lazer: 125% do orçado em Fev/27 (R$ 250,00 de R$ 200,00).',
    ]);
    d.settings.alerts['budget-near'] = { enabled: true, threshold: 0.9 };
    expect(evaluateAlerts(d, '2027-02-10').filter((a) => a.ruleId === 'budget-near')).toHaveLength(1);
  });
});

describe('entradas por fonte', () => {
  it('o recebido é a soma das fontes quando informadas', () => {
    expect(closingIncome({ incomeRealized: 100, incomeBySource: { salary: 2000, 'rec-youtube': 450.5 } })).toBe(2450.5);
    expect(closingIncome({ incomeRealized: 100, incomeBySource: {} })).toBe(100);
    expect(closingIncome({ incomeRealized: 100 })).toBe(100);
    const d = sampleData();
    const r = realizeMonth(d, d.scenarios[0], '2027-02', { month: '2027-02', incomeRealized: 0, incomeBySource: { salary: 2900, x: 100 }, fixedRealized: {}, savedBalance: 0, note: '', closedAt: '' });
    expect(r.income).toBe(3000);
  });
});

describe('calendário', () => {
  it('lista fixos com dia, parcelas e recorrentes do mês', () => {
    const d = sampleData();
    d.recurringExpenses = [{ id: 'r', amount: 50, category: 'Lazer', note: 'Streaming', day: 15, startMonth: '2027-01', generatedThrough: '2027-02' }];
    d.debts[0].paid[1] = true;
    const ag = monthAgenda(d, '2027-02', '2027-02-12');
    expect(ag.map((a) => [a.date, a.kind, a.name, a.amount, a.done])).toEqual([
      ['2027-02-10', 'fixed', 'Aluguel', 1000, false],
      ['2027-02-10', 'installment', 'Dívida parcelada 2/7', 450, true],
      ['2027-02-15', 'recurring', 'Streaming', 50, true],
      ['2027-02-20', 'fixed', 'Energia', 300, false],
    ]);
    expect(undatedFixed(d, '2027-02').map((c) => c.id)).toEqual(['agua-beber', 'agua-banho', 'gas']);
    d.debts[0].paid[1] = false;
    expect(monthAgenda(d, '2027-02', '2027-02-12').find((a) => a.kind === 'installment')?.overdue).toBe(true);
  });
  it('monta a grade começando no domingo', () => {
    const g = monthGrid('2027-02'); // 1º/02/2027 é segunda
    expect(g[0]).toEqual([null, '2027-02-01', '2027-02-02', '2027-02-03', '2027-02-04', '2027-02-05', '2027-02-06']);
    expect(g.flat().filter(Boolean)).toHaveLength(28);
    expect(g.every((w) => w.length === 7)).toBe(true);
  });
});

describe('lançamento rápido', () => {
  it('sugere as combinações mais repetidas e ordena categorias pelo uso', () => {
    const d = sampleData();
    d.expenses = [
      exp('1', '2027-02-01', 25, 'Transporte', { note: 'Uber' }),
      exp('2', '2027-02-03', 25, 'Transporte', { note: 'uber' }),
      exp('3', '2027-02-04', 40, 'Cuidados pessoais', { note: 'Barbeiro' }),
      exp('4', '2027-02-05', 99, 'Saúde e academia', { recurringId: 'r' }),
      exp('5', '2026-06-01', 10, 'Lazer'),
    ];
    const picks = quickPicks(d, '2027-02-10');
    expect(picks.map((p) => [p.category, p.amount, p.uses])).toEqual([['Transporte', 25, 2], ['Cuidados pessoais', 40, 1]]);
    expect(categoriesByUse(d, '2027-02-10').slice(0, 3)).toEqual(['Transporte', 'Cuidados pessoais', 'Saúde e academia']);
  });
});

describe('pode gastar hoje', () => {
  it('divide o que resta do orçamento de variáveis pelos dias restantes', () => {
    const d = sampleData();
    d.settings.variableBudgets = { Transporte: 300 };
    d.expenses = [exp('a', '2027-02-02', 100, 'Transporte')];
    expect(dailyAllowance(d, '2027-02-19')).toEqual({ perDay: 20, remaining: 200, daysLeft: 10, basis: 'budget' });
  });
  it('sem orçamento, usa o que sobra depois de fixos e dívidas', () => {
    const d = sampleData();
    const p = projectMonth(d, d.scenarios[0], '2027-02').totals;
    const a = dailyAllowance(d, '2027-02-28');
    expect(a.basis).toBe('surplus');
    expect(a.daysLeft).toBe(1);
    expect(a.remaining).toBe(Math.round((p.income - p.fixed - p.debts) * 100) / 100);
  });
});

describe('gráficos do ano', () => {
  it('traz prevista, realizada (meses fechados) e saldo', () => {
    const d = sampleData();
    d.closings = [{ month: '2027-02', incomeRealized: 2900, fixedRealized: {}, savedBalance: 5000, note: '', closedAt: 'x' }];
    const s = yearSeries(d, 2027);
    expect(s).toHaveLength(12);
    expect(s[0].realized).toBeNull();
    expect(s[1]).toMatchObject({ month: '2027-02', saved: 5000, savedProjected: false });
    expect(s[1].realized).not.toBeNull();
    expect(s[2].savedProjected).toBe(true);
    expect(s[2].saved).toBeGreaterThan(5000);
  });
  it('soma o gasto do ano por categoria', () => {
    const d = sampleData();
    d.expenses = [exp('a', '2027-01-02', 10, 'A'), exp('b', '2027-05-02', 30, 'A'), exp('c', '2027-05-02', 20, 'B'), exp('d', '2028-01-01', 99, 'B')];
    expect(yearCategoryTotals(d, 2027).map((x) => [x.category, x.value])).toEqual([['A', 40], ['B', 20]]);
  });
});

describe('exportação v1.4', () => {
  it('inclui recorrentes, orçamento, divididos e entradas por fonte', async () => {
    const { buildStateMarkdown } = await import('./export');
    const d = sampleData();
    d.settings.variableBudgets = { Transporte: 100 };
    d.recurringExpenses = [{ id: 'r', amount: 99.9, category: 'Saúde e academia', note: 'Academia', day: 5, startMonth: '2027-01', generatedThrough: null }];
    d.expenses = [exp('a', '2027-02-02', 80, 'Transporte', { shared: { paidBy: 'me', myPct: 50 } })];
    d.closings = [{ month: '2027-02', incomeRealized: 0, incomeBySource: { salary: 2888, 'rec-youtube': 500, extra: 50 }, fixedRealized: {}, savedBalance: 1000, note: '', closedAt: 'x' }];
    const md = buildStateMarkdown(d, '2027-02-10').replace(/\s/g, ' ');
    expect(md).toContain('## Gastos recorrentes');
    expect(md).toContain('Academia (Saúde e academia): R$ 99,90 todo dia 5.');
    expect(md).toContain('Transporte: R$ 40,00 de R$ 100,00 (40%).');
    expect(md).toContain('Namorada deve R$ 40,00 ao usuário');
    expect(md).toMatch(/Fev\/27: Salário CLT R\$ 2\.888,00; YouTube R\$ 500,00; Outras entradas R\$ 50,00\./);
  });
});
