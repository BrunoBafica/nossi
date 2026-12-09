import { Injectable, computed, inject, signal } from '@angular/core';
import { StoreService } from '../core/store.service';
import { AppState, Kid } from '../core/models';
import { initialState } from '../core/constants';
export interface ViewerLink { hid: string; kidId: string; n: string }

/** Demonstração: o "filho" é o primeiro filho dos dados de exemplo; marca tarefas pelo mesmo store. */
@Injectable({ providedIn: 'root' })
export class ViewerService {
  private readonly store = inject(StoreService);
  readonly status = signal<'loading' | 'ready' | 'revoked' | 'error'>('ready');
  readonly link = computed<ViewerLink | null>(() => { const k = this.store.state().kids[0]; return k ? { hid: 'demo', kidId: k.id, n: k.n } : null; });
  readonly state = computed<AppState>(() => {
    const s = this.store.state(), k = s.kids[0];
    return k ? { ...s, kids: [k], payments: s.payments.filter((p) => p.kidId === k.id), separations: s.separations.filter((p) => p.kidId === k.id) } : initialState();
  });
  readonly kid = computed<Kid | undefined>(() => this.state().kids[0]);
  isClosed(date: string) { const k = this.kid(); return !!k && this.store.isClosed(k.id, date); }
  async toggleTask(date: string, itemId: string): Promise<boolean> {
    const k = this.kid();
    if (!k || this.isClosed(date)) return false;
    this.store.setRoutineDone(k.id, date, itemId, !this.state().log[`${k.id}|${date}`]?.r[itemId]);
    return true;
  }
}
