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
  /** Dia de vencimento (1–31), para o calendário e os lembretes. null = sem data. */
  dueDay?: number | null;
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

/** Gasto pago por um e dividido com outra pessoa (acerto de contas). */
export interface SharedSplit {
  /** Quem pagou: o usuário ou a pessoa com quem divide. */
  paidBy: 'me' | 'partner';
  /** Parte do usuário, em % (50 = metade). */
  myPct: number;
  /** true = já acertado (não entra no saldo do acerto). */
  settled?: boolean;
}

export interface Expense {
  id: string;
  date: DateKey;
  /** Valor total pago. Se compartilhado, a parte do usuário é amount × myPct (ver core/shared.ts). */
  amount: number;
  category: string;
  note?: string;
  tags?: string[];
  shared?: SharedSplit | null;
  /** Gerado por um gasto recorrente. */
  recurringId?: string | null;
  /** Momento da inclusão (ISO), para ordenar lançamentos do mesmo dia. */
  createdAt?: string;
  /** Identificador externo (ex.: FITID do OFX) para não importar duas vezes. */
  externalId?: string | null;
}

/** Gasto que se repete todo mês (academia, assinatura): o app lança sozinho no dia. */
export interface RecurringExpense {
  id: string;
  amount: number;
  category: string;
  note?: string;
  tags?: string[];
  /** Dia do mês (1–31; em meses curtos cai no último dia). */
  day: number;
  startMonth: MonthKey;
  endMonth?: MonthKey | null;
  /** Último mês já lançado (null = nenhum). Apagar um lançamento gerado não faz ele voltar. */
  generatedThrough: MonthKey | null;
}

/** Fechamento de um mês: o realizado informado pelo usuário. */
export interface Closing {
  month: MonthKey;
  /** Entradas realmente recebidas no caixa (= soma de incomeBySource quando preenchido). */
  incomeRealized: number;
  /** Recebido por fonte (chave da linha de entrada prevista, ex.: 'salary', 'rec-youtube', ou 'extra-…'). */
  incomeBySource?: Record<string, number>;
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
  /** Nome de quem divide gastos com o usuário (acerto de contas). Vazio = "outra pessoa". */
  partnerName: string;
  /** Regras do usuário para categorizar importação: palavra-chave → categoria (somam-se a /rules). */
  categoryRules: CategoryRule[];
}

export interface CategoryRule {
  keyword: string;
  category: string;
}

export interface AppData {
  profile: Profile;
  settings: Settings;
  fixedCosts: FixedCost[];
  debts: Debt[];
  expenses: Expense[];
  closings: Closing[];
  scenarios: Scenario[];
  recurringExpenses: RecurringExpense[];
  budgetPlans: BudgetPlan[];
  netWorthItems: NetWorthItem[];
  goals: Goal[];
}

/** Meta: juntar `target` até `targetMonth` (ou sem prazo). O dinheiro vem do "Guardar" do plano do mês. */
export interface Goal {
  id: string;
  name: string;
  target: number;
  /** Mês-limite (inclusive). null = sem prazo. */
  targetMonth: MonthKey | null;
  /** Quanto foi guardado para a meta em cada mês. */
  contributions: Record<MonthKey, number>;
  createdAt: string;
}

/**
 * Orçamento base zero de um mês: cada real da renda prevista recebe um destino.
 * Sem plano, o mês usa o orçamento padrão das configurações (settings.variableBudgets).
 */
export interface BudgetPlan {
  month: MonthKey;
  /** Orçamento de cada categoria de variável neste mês. */
  budgets: Record<string, number>;
  /** Quanto guardar no mês (destino explícito da sobra). */
  saving: number;
}

export type NetWorthKind = 'asset' | 'liability';

/** Item de patrimônio informado pelo usuário (investimento, FGTS, carro, empréstimo...). */
export interface NetWorthItem {
  id: string;
  name: string;
  kind: NetWorthKind;
  /** Valor informado em cada mês (vale até o próximo informado). */
  values: Record<MonthKey, number>;
}
