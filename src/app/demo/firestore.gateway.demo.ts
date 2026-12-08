import { Injectable } from '@angular/core';
import { initialState, newKid } from '../core/constants';
import { logKey } from '../core/calc';
import { ymd } from '../core/date-utils';
import { Config, CoreHandlers, DataGateway } from '../core/gateway';
import { AppState, DayLog } from '../core/models';

function seed(): AppState {
  const s = initialState();
  s.bonus = 100;
  s.kids = [newKid('Ana', 0, true), newKid('Pedro', 1, true)];
  const today = new Date();
  for (let day = 1; day <= today.getDate(); day++) {
    const d = ymd(new Date(today.getFullYear(), today.getMonth(), day));
    const wd = new Date(d + 'T12:00:00').getDay();
    if (wd === 0 || wd === 6) continue;
    s.kids.forEach((k, ki) => {
      const todo = k.r.filter((i) => i.d.includes(wd));
      const doneCount = (day + ki) % 4 === 0 ? todo.length : Math.max(todo.length - 1 - ((day + ki) % 3), 0);
      const log: DayLog = { r: {}, a: {} };
      todo.slice(0, doneCount).forEach((i) => (log.r[i.id] = 1));
      if ((day + ki) % 3 === 0) log.a['a1'] = 1;
      if ((day + ki) % 5 === 0) log.a['a3'] = 1;
      if ((day + ki) % 6 === 0) log.a['a4'] = 1;
      s.log[logKey(k.id, d)] = log;
    });
  }
  return s;
}

/** Versão de demonstração: dados de exemplo só em memória (substitui o gateway do Firestore). */
@Injectable({ providedIn: 'root' })
export class FirestoreGateway implements DataGateway {
  private mem: AppState = seed();

  watchCore(_hid: string, h: CoreHandlers) {
    queueMicrotask(() => {
      h.kids(structuredClone(this.mem.kids));
      h.config({ acts: structuredClone(this.mem.acts), bonus: this.mem.bonus } as Config);
      h.closings(structuredClone(this.mem.closings));
      h.payments(structuredClone(this.mem.payments));
      h.separations(structuredClone(this.mem.separations));
    });
    return () => undefined;
  }

  watchLogs(_hid: string, from: string, to: string, onData: (r: Record<string, DayLog>) => void, _onError?: (code: string) => void) {
    const rec: Record<string, DayLog> = {};
    for (const [k, v] of Object.entries(this.mem.log)) { const d = k.split('|')[1]; if (d >= from && d <= to) rec[k] = structuredClone(v); }
    queueMicrotask(() => onData(rec));
    return () => undefined;
  }

  async persist(_hid: string, prev: AppState, next: AppState, _by?: string) {
    const log = { ...this.mem.log, ...structuredClone(next.log) };
    for (const k of Object.keys(prev.log)) if (!(k in next.log)) delete log[k];
    this.mem = { ...structuredClone(next), log };
  }

  async readLegacy(_code: string): Promise<unknown> { throw new Error('indisponível na demonstração'); }
  async exportAll(_hid?: string) { return { demo: true }; }
  async deleteAll(_hid?: string) { /* nada */ }
}
