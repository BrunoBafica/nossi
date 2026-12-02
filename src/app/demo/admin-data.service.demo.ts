import { Injectable, computed, signal } from '@angular/core';
import { AdminData, FamilyRow, familyRows, overview } from '../core/admin-metrics';

const DAY = 86400000;
const FAMS = ['Silva', 'Souza', 'Oliveira', 'Santos', 'Pereira', 'Lima', 'Costa', 'Ribeiro', 'Almeida', 'Carvalho', 'Gomes', 'Martins', 'Araújo', 'Barbosa', 'Rocha',
  'Dias', 'Moreira', 'Nunes', 'Mendes', 'Cardoso', 'Teixeira', 'Freitas', 'Pinto', 'Cavalcanti', 'Monteiro', 'Moura', 'Correia', 'Vieira', 'Azevedo', 'Campos',
  'Duarte', 'Farias', 'Batista', 'Ramos', 'Lopes', 'Machado', 'Siqueira', 'Borges', 'Peixoto', 'Fonseca'];
const NAMES = ['Ana', 'Pedro', 'Lia', 'Davi', 'Bia', 'Caio', 'Helena', 'Miguel', 'Laura', 'Théo', 'Sofia', 'Enzo'];
const COLORS = ['#e5484d', '#3e63dd', '#12a594', '#f76b15', '#8e4ec6', '#d6409f'];

function rng(seed: number) { let s = seed; return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; }; }

export function buildDemoData(now: number): AdminData {
  const r = rng(42);
  const d: AdminData = { households: [], kids: [], logs: [], closings: [], payments: [], invites: [], audit: [], loadedAt: now };
  FAMS.forEach((f, i) => {
    const hid = `fam${String(i + 1).padStart(3, '0')}`;
    const age = Math.floor(r() * r() * 220) + (i < 4 ? 1 : 0);
    const createdAt = now - age * DAY;
    const nm = 1 + Math.floor(r() * 3);
    const members = Array.from({ length: nm }, (_, j) => ({ uid: `${hid}-u${j}`, n: j === 0 ? `Responsável ${f}` : `Familiar ${j} ${f}`, e: `${j === 0 ? 'contato' : 'familiar' + j}@${f.toLowerCase().replace(/[^a-z]/g, '')}.com.br`, owner: j === 0 }));
    const suspended = i === 17;
    d.households.push({ id: hid, name: `Família ${f}`, ownerUid: members[0].uid, members, createdAt, status: suspended ? 'suspended' : 'active', note: suspended ? 'Conteúdo impróprio nos nomes das atividades (denúncia).' : '' });
    const nk = i % 9 === 0 ? 0 : 1 + Math.floor(r() * 3.6);
    const activity = r(); // 0..1: probabilidade de uso
    for (let k = 0; k < nk; k++) {
      const kid = { hid, id: `${hid}-k${k}`, n: NAMES[(i + k * 5) % NAMES.length], c: COLORS[(i + k) % COLORS.length], routines: 3 + Math.floor(r() * 6) };
      d.kids.push(kid);
      const lastDays = activity < 0.2 ? 40 + Math.floor(r() * 60) : activity < 0.4 ? 8 + Math.floor(r() * 20) : 0;
      for (let day = lastDays; day < Math.min(90, age); day++) {
        if (r() < 0.35 + activity * 0.6) {
          const t = now - day * DAY;
          d.logs.push({ hid, kidId: kid.id, date: new Date(t).toISOString().slice(0, 10), done: 1 + Math.floor(r() * kid.routines), acts: Math.floor(r() * 3), updatedAt: t });
        }
      }
      if (age > 40 && activity > 0.3) {
        for (let m = 1; m <= Math.min(5, Math.floor(age / 30)); m++) {
          const dt = new Date(now - m * 30 * DAY);
          const net = 2000 + Math.floor(r() * 9000);
          d.closings.push({ hid, kidId: kid.id, month: dt.toISOString().slice(0, 7), net, pct: 60 + Math.floor(r() * 40), closedAt: dt.getTime() });
          if (r() < 0.75) d.payments.push({ hid, kidId: kid.id, amount: Math.round(net * (0.7 + r() * 0.3)), date: new Date(dt.getTime() + 3 * DAY).toISOString().slice(0, 10), createdAt: dt.getTime() });
        }
      }
    }
    if (i % 6 === 0) d.invites.push({ email: `avo${i}@exemplo.com`, hid, familyName: `Família ${f}`, createdAt: now - 2 * DAY, expiresAt: now + 5 * DAY });
    if (i % 11 === 0) d.invites.push({ email: `tio${i}@exemplo.com`, hid, familyName: `Família ${f}`, createdAt: now - 14 * DAY, expiresAt: now - 7 * DAY });
  });
  d.audit.push({ id: 'a1', by: 'adm', byEmail: 'admin@nossi.demo', action: 'suspender-familia', target: 'fam018', detail: 'Denúncia de conteúdo impróprio nos nomes das atividades.', at: now - 3 * DAY });
  return d;
}

/** Demonstração: dados fictícios, em memória. */
@Injectable({ providedIn: 'root' })
export class AdminDataService {
  readonly data = signal<AdminData | null>(buildDemoData(Date.now()));
  readonly loading = signal(false);
  readonly error = signal('');
  readonly now = signal(Date.now());
  readonly rows = computed<FamilyRow[]>(() => { const d = this.data(); return d ? familyRows(d, this.now()) : []; });
  readonly overview = computed(() => { const d = this.data(); return d ? overview(d, this.now()) : null; });

  async load() { this.loading.set(true); await new Promise((r) => setTimeout(r, 350)); this.now.set(Date.now()); this.data.update((d) => (d ? { ...d, loadedAt: Date.now() } : d)); this.loading.set(false); }

  private patch(hid: string, p: Partial<{ status: 'active' | 'suspended'; note: string }>, action: string, detail: string) {
    this.data.update((d) => d && ({
      ...d,
      households: d.households.map((h) => (h.id === hid ? { ...h, ...p } : h)),
      audit: [{ id: 'a' + Date.now(), by: 'adm', byEmail: 'admin@nossi.demo', action, target: hid, detail, at: Date.now() }, ...d.audit],
    }));
  }
  async setStatus(hid: string, status: 'active' | 'suspended', reason: string) { this.patch(hid, { status }, status === 'suspended' ? 'suspender-familia' : 'reativar-familia', reason); }
  async setNote(hid: string, note: string) { this.patch(hid, { note }, 'nota-familia', note); }
}
