import { round2 } from './money';
import { addMonths, daysInMonth, monthOf, parseMonth, toMonthKey } from './months';
import type { Bracket, CltIncome, IrBracket, MonthKey, TaxParams } from './types';

/** INSS progressivo: cada faixa incide só sobre a parte do salário dentro dela; acima do teto não incide. */
export function calcInss(gross: number, brackets: Bracket[]): number {
  let total = 0;
  let lower = 0;
  for (const b of brackets) {
    const upper = b.upTo ?? Infinity;
    if (gross <= lower) break;
    total += (Math.min(gross, upper) - lower) * b.rate;
    lower = upper;
  }
  return round2(total);
}

/** Tabela com parcela a deduzir: imposto = base × alíquota − dedução da faixa. */
export function applyIrTable(base: number, table: IrBracket[]): number {
  if (base <= 0) return 0;
  const b = table.find((x) => x.upTo === null || base <= x.upTo) ?? table[table.length - 1];
  return Math.max(0, round2(base * b.rate - b.deduction));
}

/**
 * IRRF mensal. Base = bruto − INSS. Até a faixa de isenção o imposto é zero;
 * entre a isenção e o limite do redutor, aplica a redução de transição (a − b × renda).
 */
export function calcIrrf(gross: number, inss: number, tax: TaxParams): number {
  if (gross <= tax.irExemptUpTo) return 0;
  const raw = applyIrTable(gross - inss, tax.irrf);
  if (gross <= tax.irReducerUpTo) {
    const reduction = Math.max(0, tax.irReducerA - tax.irReducerB * gross);
    return Math.max(0, round2(raw - reduction));
  }
  return raw;
}

/** PLR: sem INSS, IR exclusivo pela tabela própria. Retorna o líquido. */
export function plrNet(gross: number, tax: TaxParams): { gross: number; ir: number; net: number } {
  const ir = applyIrTable(gross, tax.plr);
  return { gross: round2(gross), ir, net: round2(gross - ir) };
}

export interface Payslip {
  /** Mês trabalhado (competência). */
  workMonth: MonthKey;
  /** Fração do mês trabalhada (1 = mês cheio). */
  fraction: number;
  gross: number;
  inss: number;
  irrf: number;
  healthPlan: number;
  mealVoucherDiscount: number;
  other: { name: string; amount: number }[];
  net: number;
}

/**
 * Fração do 1º mês: dias trabalhados ÷ 30, contando do dia de início ao fim do mês (limitado a 30).
 * Suposição: começo no dia 1 = mês cheio.
 */
export function firstMonthFraction(startDate: string): number {
  const day = Number(startDate.slice(8, 10));
  const days = Math.min(30, daysInMonth(monthOf(startDate)) - day + 1);
  return days / 30;
}

export function payslip(clt: CltIncome, tax: TaxParams, workMonth: MonthKey, fraction = 1): Payslip {
  const gross = round2(clt.grossSalary * fraction);
  const inss = calcInss(gross, tax.inss);
  const irrf = calcIrrf(gross, inss, tax);
  const healthPlan = round2(clt.healthPlan);
  // Suposição: o desconto do VR acompanha a proporção de dias (o VR do 1º mês também é proporcional).
  const mealVoucherDiscount = round2(clt.mealVoucherMonthly * clt.mealVoucherDiscountPct * fraction);
  const other = clt.otherDeductions.map((d) => ({ name: d.name, amount: round2(d.amount) }));
  const net = round2(
    gross - inss - irrf - healthPlan - mealVoucherDiscount - other.reduce((a, b) => a + b.amount, 0),
  );
  return { workMonth, fraction, gross, inss, irrf, healthPlan, mealVoucherDiscount, other, net };
}

/** Salário que cai no caixa no mês `cashMonth` (o salário do mês M é pago em M+1). */
export function salaryPaidIn(clt: CltIncome, tax: TaxParams, cashMonth: MonthKey): Payslip | null {
  if (!clt.enabled || !clt.startDate) return null;
  const workMonth = addMonths(cashMonth, -1);
  const startMonth = monthOf(clt.startDate);
  if (workMonth < startMonth) return null;
  const fraction = workMonth === startMonth ? firstMonthFraction(clt.startDate) : 1;
  return payslip(clt, tax, workMonth, fraction);
}

/** Avos do 13º no ano: meses com pelo menos 15 dias trabalhados. */
export function thirteenthAvos(clt: CltIncome, year: number): number {
  const startMonth = monthOf(clt.startDate);
  let avos = 0;
  for (let m = 1; m <= 12; m++) {
    const key = toMonthKey(year, m);
    if (key < startMonth) continue;
    if (key === startMonth) {
      const day = Number(clt.startDate.slice(8, 10));
      if (daysInMonth(key) - day + 1 >= 15) avos++;
    } else avos++;
  }
  return avos;
}

export interface Thirteenth {
  year: number;
  avos: number;
  total: number;
  first: { month: MonthKey; amount: number };
  second: { month: MonthKey; gross: number; inss: number; irrf: number; amount: number };
}

/**
 * 13º: 1ª parcela (50%, sem desconto) em novembro; 2ª em dezembro, com INSS e IR calculados
 * sobre o total. Quem começa em dezembro recebe tudo na 2ª parcela.
 */
export function thirteenth(clt: CltIncome, tax: TaxParams, year: number): Thirteenth | null {
  if (!clt.enabled || !clt.receives13th || !clt.startDate) return null;
  if (parseMonth(monthOf(clt.startDate)).year > year) return null;
  const avos = thirteenthAvos(clt, year);
  if (avos === 0) return null;
  const total = round2((clt.grossSalary * avos) / 12);
  const nov = toMonthKey(year, 11);
  const firstAmount = monthOf(clt.startDate) <= nov ? round2(total / 2) : 0;
  const inss = calcInss(total, tax.inss);
  const irrf = calcIrrf(total, inss, tax);
  const secondGross = round2(total - firstAmount);
  return {
    year,
    avos,
    total,
    first: { month: nov, amount: firstAmount },
    second: { month: toMonthKey(year, 12), gross: secondGross, inss, irrf, amount: round2(secondGross - inss - irrf) },
  };
}
