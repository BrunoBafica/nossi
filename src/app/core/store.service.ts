import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { AuthService } from './auth.service';
import { actCounts, closingKey, logKey, summarizeMonth } from './calc';
import { initialState, newKid, uid } from './constants';
import { firstOfMonth, lastOfMonth, shiftDay, ymd } from './date-utils';
import { FamilyService } from './family.service';
import { Config } from './gateway';
import { FirestoreGateway } from './firestore.gateway';
import { Activity, ActivityType, AppState, Closing, DayLog, Kid, Payment, RoutineItem, Separation, SeparationKind } from './models';
import { ToastService } from './toast.service';
import { ViewState } from './view-state';

const RECENT_PAST_DAYS = 90;
const RECENT_FUTURE_DAYS = 45;
const defaults = (): Config => { const s = initialState(); return { acts: s.acts, bonus: s.bonus }; };
const num = (v: unknown, d = 0) => (typeof v === 'number' && isFinite(v) ? v : d);

/** Converte o formato do app antigo (valores em reais) para o atual (centavos). */
export function migrateLegacy(raw: unknown): { kids: Kid[]; acts: Activity[]; bonus: number; log: Record<string, DayLog> } {
  const o = (raw ?? {}) as Partial<{ kids: Kid[]; acts: Activity[]; bonus: number; log: Record<string, DayLog> }>;
  return {
    kids: (o.kids ?? []).map((k, i) => ({ ...k, o: i })),
    acts: (o.acts ?? []).map((a) => ({ ...a, v: Math.round(num(a.v) * 100) })),
    bonus: Math.round(num(o.bonus) * 100),
    log: o.log ?? {},
  };
}

@Injectable({ providedIn: 'root' })
export class StoreService {
  private readonly gw = inject(FirestoreGateway);
  private readonly family = inject(FamilyService);
  private readonly auth = inject(AuthService);
  private readonly view = inject(ViewState);
  private readonly toast = inject(ToastService);

  private readonly kids = signal<Kid[]>([]);
  private readonly config = signal<Config>(defaults());
  private readonly logs = signal<Record<string, DayLog>>({});
  private readonly closings = signal<Record<string, Closing>>({});
  private readonly payments = signal<Payment[]>([]);
  private readonly separations = signal<Separation[]>([]);
  private readonly recs = { recent: {} as Record<string, DayLog>, visible: {} as Record<string, DayLog> };
  private recentRange = { from: '', to: '' };
  private unsubCore?: () => void;
  private unsubRecent?: () => void;
  private unsubVisible?: () => void;

  readonly syncError = signal('');
  readonly state = computed<AppState>(() => ({
    kids: this.kids(), acts: this.config().acts, bonus: this.config().bonus,
    log: this.logs(), closings: this.closings(), payments: this.payments(), separations: this.separations(),
  }));

  constructor() {
    effect(() => { const id = this.family.householdId(); untracked(() => this.connect(id)); });
    effect(() => { const id = this.family.householdId(); const m = this.view.month(); untracked(() => this.watchVisible(id, m)); });
  }

  // ---------- mutações ----------
  addKid(name: string, withTemplate: boolean): string {
    const k = newKid(name, this.state().kids.length, withTemplate);
    this.update((s) => { s.kids.push(k); });
    return k.id;
  }
  deleteKid(id: string) {
    this.update((s) => {
      s.kids = s.kids.filter((k) => k.id !== id);
      for (const key of Object.keys(s.log)) if (key.startsWith(id + '|')) delete s.log[key];
    });
  }
  renameKid(id: string, n: string) { this.kidOp(id, (k) => { k.n = n.trim() || k.n; }); }

  /** `set`: 'r' = rotina escolar, 'rv' = rotina de férias. */
  addRoutineItem(kidId: string, set: RoutineSet = 'r') {
    this.kidOp(kidId, (k) => routineList(k, set).push({ id: uid(), h: '08:00', n: 'Nova tarefa', d: [1, 2, 3, 4, 5] }));
  }
  patchRoutineItem(kidId: string, itemId: string, patch: Partial<RoutineItem>, set: RoutineSet = 'r') {
    this.kidOp(kidId, (k) => { const i = routineList(k, set).find((x) => x.id === itemId); if (i) Object.assign(i, patch); });
  }
  toggleRoutineDay(kidId: string, itemId: string, day: number, set: RoutineSet = 'r') {
    this.kidOp(kidId, (k) => {
      const i = routineList(k, set).find((x) => x.id === itemId);
      if (i) i.d = i.d.includes(day) ? i.d.filter((x) => x !== day) : [...i.d, day];
    });
  }
  removeRoutineItem(kidId: string, itemId: string, set: RoutineSet = 'r') {
    this.kidOp(kidId, (k) => { if (set === 'rv') k.rv = (k.rv ?? []).filter((x) => x.id !== itemId); else k.r = k.r.filter((x) => x.id !== itemId); });
  }

  /** Cria a rotina de férias como cópia da escolar (só se ainda não existir). */
  createVacationRoutine(kidId: string) { this.kidOp(kidId, (k) => ensureVacation(k)); }

  /** Liga ou desliga o modo férias do filho a partir de hoje. A rotina de férias nasce como cópia da escolar. */
  setVacation(kidId: string, on: boolean) {
    const today = ymd(new Date());
    this.kidOp(kidId, (k) => {
      const list = [...(k.vac ?? [])];
      const open = list.findIndex((p) => !p.t);
      if (on) {
        if (open >= 0) return;
        ensureVacation(k);
        list.push({ f: today });
      } else {
        if (open < 0) return;
        if (list[open].f >= today) list.splice(open, 1); else list[open] = { ...list[open], t: today };
      }
      k.vac = list;
    });
    this.toast.ok(on ? 'Modo férias ligado.' : 'Voltou para a rotina escolar.');
  }

  addActivity(t: ActivityType) { this.update((s) => { s.acts.push({ id: uid(), n: 'Nova atividade', v: 100, t }); }); }
  patchActivity(id: string, patch: Partial<Activity>) {
    this.update((s) => { const a = s.acts.find((x) => x.id === id); if (a) Object.assign(a, patch); });
  }
  removeActivity(id: string) { this.update((s) => { s.acts = s.acts.filter((x) => x.id !== id); }); }
  /** `cents` em centavos. */
  setBonus(cents: number) { this.update((s) => { s.bonus = cents; }); }

  isClosed(kidId: string, date: string) { return !!this.closings()[closingKey(kidId, date.slice(0, 7))]; }

  setRoutineDone(kidId: string, d: string, itemId: string, done: boolean) {
    if (this.guardClosed(kidId, d)) return;
    this.update((s) => { const l = this.dayLog(s, kidId, d); if (done) l.r[itemId] = 1; else delete l.r[itemId]; });
  }
  incActivity(kidId: string, d: string, actId: string, delta: number) {
    if (this.guardClosed(kidId, d)) return;
    this.update((s) => { const l = this.dayLog(s, kidId, d); l.a[actId] = Math.max(0, (l.a[actId] ?? 0) + delta); });
  }

  /** Fecha o mês de um filho: grava uma foto imutável do resultado. */
  closeMonth(kidId: string, month: string) {
    const s = this.state();
    const kid = s.kids.find((k) => k.id === kidId);
    if (!kid || s.closings[closingKey(kidId, month)]) return;
    const summary = summarizeMonth(s, kid, month, ymd(new Date()));
    const closing: Closing = { kidId, month, summary, byAct: actCounts(s.acts, summary), closedAt: Date.now(), closedBy: this.uid() };
    this.update((x) => { x.closings[closingKey(kidId, month)] = closing; });
    this.toast.ok('Mês fechado. Os valores ficam congelados.');
  }
  reopenMonth(kidId: string, month: string) {
    this.update((x) => { delete x.closings[closingKey(kidId, month)]; });
    this.toast.ok('Mês reaberto.');
  }

  addPayment(kidId: string, amount: number, date: string, note: string) {
    if (amount <= 0) return;
    const p: Payment = { id: uid(), kidId, amount, date, note: note.trim().slice(0, 200), by: this.uid(), createdAt: Date.now() };
    this.update((x) => { x.payments = [p, ...x.payments]; });
    this.toast.ok('Pagamento registrado.');
  }
  /** Marca o investimento ou o dízimo de um mês fechado como separado (valor em centavos). */
  markSeparated(kidId: string, month: string, kind: SeparationKind, amount: number) {
    if (amount <= 0) return;
    const id = `${kidId}_${month}_${kind}`;
    const x: Separation = { id, kidId, month, kind, amount, date: ymd(new Date()), by: this.uid(), createdAt: Date.now() };
    this.update((s) => { s.separations = [...s.separations.filter((y) => y.id !== id), x]; });
    this.toast.ok(kind === 'invest' ? 'Investimento marcado como guardado.' : 'Dízimo marcado como entregue.');
  }
  unmarkSeparated(id: string) { this.update((s) => { s.separations = s.separations.filter((y) => y.id !== id); }); }

  removePayment(id: string) { this.update((x) => { x.payments = x.payments.filter((p) => p.id !== id); }); }

  /** Importa os dados do app antigo (documento families/{código}); converte reais -> centavos. */
  async importLegacy(code: string) {
    const old = migrateLegacy(await this.gw.readLegacy(code));
    this.update((s) => { s.kids = old.kids; s.acts = old.acts; s.bonus = old.bonus; s.log = old.log; });
  }

  exportAll() { return this.gw.exportAll(this.family.householdId() ?? ''); }

  // ---------- internos ----------
  private uid() { return this.auth.user()?.uid ?? 'anon'; }
  private guardClosed(kidId: string, d: string) {
    if (!this.isClosed(kidId, d)) return false;
    this.toast.error('Este mês está fechado. Reabra o mês para editar.');
    return true;
  }
  private dayLog(s: AppState, kidId: string, d: string): DayLog { return (s.log[logKey(kidId, d)] ??= { r: {}, a: {} }); }
  private kidOp(id: string, fn: (k: Kid) => void) { this.update((s) => { const k = s.kids.find((x) => x.id === id); if (k) fn(k); }); }

  private update(fn: (s: AppState) => void) {
    const prev = this.state();
    const next = structuredClone(prev);
    fn(next);
    this.kids.set(next.kids);
    this.config.set({ acts: next.acts, bonus: next.bonus });
    this.closings.set(next.closings);
    this.payments.set(next.payments);
    this.separations.set(next.separations);
    this.applyLocalLogs(next.log);
    const hid = this.family.householdId();
    if (!hid) return;
    this.gw.persist(hid, prev, next, this.uid()).catch((e: { code?: string }) => {
      this.syncError.set(e.code ?? 'erro');
      this.toast.error('Não foi possível salvar. Verifique a conexão e tente de novo.');
    });
  }

  private inRecent(date: string) { return date >= this.recentRange.from && date <= this.recentRange.to; }
  private mergeLogs() { this.logs.set({ ...this.recs.visible, ...this.recs.recent }); }
  private applyLocalLogs(next: Record<string, DayLog>) {
    this.recs.recent = {}; this.recs.visible = {};
    for (const [key, v] of Object.entries(next)) (this.inRecent(key.split('|')[1]) ? this.recs.recent : this.recs.visible)[key] = v;
    this.mergeLogs();
  }

  private connect(hid: string | null) {
    this.unsubCore?.(); this.unsubRecent?.(); this.unsubVisible?.();
    this.unsubCore = this.unsubRecent = this.unsubVisible = undefined;
    this.kids.set([]); this.config.set(defaults()); this.closings.set({}); this.payments.set([]); this.separations.set([]);
    this.recs.recent = {}; this.recs.visible = {}; this.logs.set({}); this.syncError.set('');
    if (!hid) return;
    const today = ymd(new Date());
    this.recentRange = { from: shiftDay(today, -RECENT_PAST_DAYS), to: shiftDay(today, RECENT_FUTURE_DAYS) };
    const onErr = (c: string) => this.syncError.set(c);
    this.unsubCore = this.gw.watchCore(hid, {
      kids: (k) => this.kids.set([...k].sort((a, b) => (a.o ?? 0) - (b.o ?? 0))),
      config: (c) => this.config.set(c ?? defaults()),
      closings: (r) => this.closings.set(r),
      payments: (p) => this.payments.set(p),
      separations: (x) => this.separations.set(x),
      error: onErr,
    });
    this.unsubRecent = this.gw.watchLogs(hid, this.recentRange.from, this.recentRange.to, (r) => { this.recs.recent = r; this.mergeLogs(); }, onErr);
  }

  /** Mês visível fora da janela recente: carrega só aquele mês. */
  private watchVisible(hid: string | null, month: string) {
    this.unsubVisible?.(); this.unsubVisible = undefined;
    this.recs.visible = {}; this.mergeLogs();
    if (!hid || !this.recentRange.from) return;
    const from = firstOfMonth(month), to = lastOfMonth(month);
    if (from >= this.recentRange.from && to <= this.recentRange.to) return;
    this.unsubVisible = this.gw.watchLogs(hid, from, to, (r) => { this.recs.visible = r; this.mergeLogs(); }, (c) => this.syncError.set(c));
  }
}

export type RoutineSet = 'r' | 'rv';
const routineList = (k: Kid, set: RoutineSet): RoutineItem[] => (set === 'rv' ? (k.rv ??= []) : k.r);
const ensureVacation = (k: Kid) => { k.rv ??= k.r.map((i) => ({ ...i, id: uid(), d: [...i.d] })); };
