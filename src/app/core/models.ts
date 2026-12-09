export interface RoutineItem { id: string; h: string; n: string; d: number[] }
/** Período em modo férias: de `f` (inclusive) até `t` (exclusive). Sem `t` = ainda em férias. Datas AAAA-MM-DD. */
export interface Vacation { f: string; t?: string }
/** `r` = rotina escolar; `rv` = rotina de férias; `vac` = períodos em que o modo férias esteve ativo. */
export interface Kid { id: string; n: string; c: string; r: RoutineItem[]; rv?: RoutineItem[]; vac?: Vacation[]; o?: number }
export type ActivityType = 'p' | 'x';
/** `v` em centavos. */
export interface Activity { id: string; n: string; v: number; t: ActivityType }
export interface DayLog { r: Record<string, 1>; a: Record<string, number> }
/** Versão do esquema de dados. 2 = valores em centavos inteiros. */
export const SCHEMA_VERSION = 2;
export interface AppState {
  kids: Kid[];
  acts: Activity[];
  /** Em centavos. */
  bonus: number;
  log: Record<string, DayLog>;
  /** Meses fechados (imutáveis), chave `${kidId}|AAAA-MM`. */
  closings: Record<string, Closing>;
  payments: Payment[];
  /** Investimento e dízimo efetivamente separados (marcados pelos responsáveis). */
  separations: Separation[];
}
export interface MonthRow { d: string; pl: number; done: number; e: number; p: number }
export interface DayPoint { d: string; pct: number | null; cum: number | null; future: boolean }
export interface ItemStat { id: string; h: string; n: string; planned: number; done: number; pct: number }
export interface MonthSummary {
  series: DayPoint[];
  rows: MonthRow[]; P: number; D: number; E: number; X: number; B: number;
  full: number; cnt: Record<string, number>; pct: number; net: number;
}

export interface ActCount { id: string; n: string; t: ActivityType; v: number; count: number }
/** Fechamento mensal: foto imutável do resultado do mês de um filho. */
export interface Closing { kidId: string; month: string; summary: MonthSummary; byAct: ActCount[]; closedAt: number; closedBy: string }
/** Pagamento registrado (valor em centavos). */
export interface Payment { id: string; kidId: string; amount: number; date: string; note: string; by: string; createdAt: number }
/** Marca de que o investimento ou o dízimo de um mês fechado foi separado. Valor em centavos. */
export type SeparationKind = 'invest' | 'tithe';
export interface Separation { id: string; kidId: string; month: string; kind: SeparationKind; amount: number; date: string; by: string; createdAt: number }
