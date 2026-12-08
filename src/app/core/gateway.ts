import { Activity, AppState, Closing, DayLog, Kid, Payment, Separation } from './models';

export interface Config { acts: Activity[]; bonus: number }

export interface CoreHandlers {
  kids: (k: Kid[]) => void;
  config: (c: Config | null) => void;
  closings: (r: Record<string, Closing>) => void;
  payments: (p: Payment[]) => void;
  separations: (s: Separation[]) => void;
  error: (code: string) => void;
}

/** Porta de acesso aos dados (Firestore em produção, memória na demonstração). */
export interface DataGateway {
  watchCore(hid: string, h: CoreHandlers): () => void;
  watchLogs(hid: string, from: string, to: string, onData: (r: Record<string, DayLog>) => void, onError: (code: string) => void): () => void;
  persist(hid: string, prev: AppState, next: AppState, by: string): Promise<void>;
  /** Lê o documento do app antigo (reais, formato antigo). */
  readLegacy(code: string): Promise<unknown>;
  exportAll(hid: string): Promise<unknown>;
  deleteAll(hid: string): Promise<void>;
}
