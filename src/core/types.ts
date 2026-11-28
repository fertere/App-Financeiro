// Modelo de dados do app. Tudo aqui é "perfil do usuário": nada é específico de uma pessoa.
// Valores monetários em reais (number), arredondados a centavos nas fronteiras de cálculo (ver money.ts).
// Meses no formato 'AAAA-MM' (ex.: '2027-01'); datas no formato 'AAAA-MM-DD'.

export type MonthKey = string;
export type DateKey = string;

/** Faixa de tabela progressiva. `upTo: null` = sem limite superior. */
export interface Bracket {
  upTo: number | null;
  rate: number; // fração: 0.075 = 7,5%
}

/** Faixa de tabela de IR com parcela a deduzir. */
export interface IrBracket {
  upTo: number | null;
  rate: number;
  deduction: number;
}

export interface TaxParams {
  /** Ano de referência dos valores padrão. */
  year: number;
  /** INSS progressivo; o último `upTo` é o teto de contribuição. */
  inss: Bracket[];
  /** Tabela mensal do IRRF (base = bruto − INSS). */
  irrf: IrBracket[];
  /** Renda tributável mensal até a qual o IR é zero. */
  irExemptUpTo: number;
  /** Redutor de transição: entre a isenção e este limite, redução = a − b × renda. */
  irReducerUpTo: number;
  irReducerA: number;
  irReducerB: number;
  /** Tabela exclusiva da PLR (sem INSS). */
  plr: IrBracket[];
}

export interface PayrollDeduction {
  id: string;
  name: string;
  amount: number;
}

export interface CltIncome {
  enabled: boolean;
  employer?: string;
  grossSalary: number;
  /** Data de início no emprego (para o 1º salário proporcional e os avos do 13º). */
  startDate: DateKey;
  healthPlan: number;
  /** Valor mensal do vale-refeição (benefício fora do caixa). */
  mealVoucherMonthly: number;
  /** Desconto em folha do VR, em fração (0.06 = 6%) do valor do VR. */
  mealVoucherDiscountPct: number;
  otherDeductions: PayrollDeduction[];
  receives13th: boolean;
}

export type RecurringKind = 'pj' | 'mei' | 'autonomo' | 'outro';

/** Renda recorrente informada já líquida (YouTube, PJ, MEI, freelas...). */
export interface RecurringIncome {
  id: string;
  name: string;
  kind: RecurringKind;
  amount: number;
  startMonth?: MonthKey | null;
  endMonth?: MonthKey | null;
}

export type EventualKind = 'plr' | 'ferias' | 'outro';

/** Renda eventual com mês de pagamento (o 13º é calculado a partir da renda CLT). */
export interface EventualIncome {
  id: string;
  name: string;
  kind: EventualKind;
  /** PLR: valor bruto (o app calcula o IR exclusivo). Outros: valor líquido. */
  amount: number;
  month: MonthKey;
  /** false = data/valor ainda a confirmar (vai para a seção "a confirmar" da exportação). */
  confirmed: boolean;
}

/** Benefício que não passa pelo caixa (registrado, mas fora do fluxo). */
export interface OffCashBenefit {
  id: string;
  name: string;
  monthlyValue: number;
}

export interface Profile {
  id: 'main';
  name: string;
  clt: CltIncome;
  recurring: RecurringIncome[];
  eventual: EventualIncome[];
  benefits: OffCashBenefit[];
  /** Itens a confirmar e decisões tomadas, exportados para análise. */
  toConfirm: string[];
  decisions: string[];
}

export type SplitRule =
  | { kind: 'mine' }
  | { kind: 'half'; since?: MonthKey | null }
  | { kind: 'percent'; myPct: number; since?: MonthKey | null };

export interface FixedCost {
  id: string;
  name: string;
  /** Valor típico. */
  amount: number;
  /** Faixa opcional; quando há teto, o orçamento usa o teto. */
  rangeMin?: number | null;
  ceiling?: number | null;
  split: SplitRule;
  startMonth?: MonthKey | null;
  endMonth?: MonthKey | null;
}

export interface Debt {
  id: string;
  name: string;
  installment: number;
  count: number;
  startMonth: MonthKey;
  /** Dia de vencimento (1–31). */
  dueDay: number;
  /** paid[i] = parcela i (0-based) paga. */
  paid: boolean[];
}

export interface Expense {
  id: string;
  date: DateKey;
  amount: number;
  category: string;
  note?: string;
}

/** Fechamento de um mês: o realizado informado pelo usuário. */
export interface Closing {
  month: MonthKey;
  /** Entradas realmente recebidas no caixa. */
  incomeRealized: number;
  /** Realizado por custo fixo (id → valor total pago, antes da divisão). */
  fixedRealized: Record<string, number>;
  /** Saldo guardado informado no fim do mês. */
  savedBalance: number;
  note: string;
  closedAt: string;
}

export interface Scenario {
  id: string;
  name: string;
  /** true = aplica as regras de divisão dos custos fixos; false = tudo 100% meu. */
  applySplits: boolean;
  include13th: boolean;
  includePlr: boolean;
  /** Férias e outras rendas eventuais. */
  includeOtherEventual: boolean;
}

export interface Settings {
  id: 'main';
  tax: TaxParams;
  /** Taxa de rendimento de referência do saldo guardado, em fração ao mês. */
  referenceYieldMonthly: number;
  categories: string[];
  /** Orçamento mensal por categoria de gasto variável. */
  variableBudgets: Record<string, number>;
  activeScenarioId: string;
  /** Saldo guardado inicial (antes do primeiro fechamento). */
  initialSavedBalance: number;
  /** Parâmetros dos alertas (ids de /rules/alerts.json). */
  alerts: Record<string, { enabled: boolean; threshold?: number }>;
}

export interface AppData {
  profile: Profile;
  settings: Settings;
  fixedCosts: FixedCost[];
  debts: Debt[];
  expenses: Expense[];
  closings: Closing[];
  scenarios: Scenario[];
}
