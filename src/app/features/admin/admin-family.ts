import { Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AdminDataService } from '../../core/admin-data.service';
import { HEALTH_LABEL } from '../../core/admin-metrics';
import { BrlPipe } from '../../core/brl.pipe';
import { inputValue } from '../../core/date-utils';
import { ToastService } from '../../core/toast.service';
import { BarChartComponent } from '../../ui/bar-chart';
import { IconComponent } from '../../ui/icon';
import { ago, dt, dtt } from './fmt';

@Component({
  imports: [RouterLink, BrlPipe, BarChartComponent, IconComponent],
  template: `
    <a routerLink="/admin/familias" class="muted sm"><app-icon name="left" [size]="14" /> Famílias</a>
    @if (fam(); as f) {
      <div class="page-h">
        <div><h1>{{ f.name }}
          @if (f.status === 'suspended') { <span class="badge neg">Suspensa</span> } @else { <span class="badge" [class.pos]="f.health === 'active'">{{ health[f.health] }}</span> }</h1>
          <div class="sub">ID {{ f.id }} · criada em {{ dt(f.createdAt) }} · última atividade {{ ago(f.lastActivity) }}</div></div>
      </div>
      <div class="kpis">
        <div class="kpi"><span class="l">Membros</span><span class="v">{{ f.members }}</span></div>
        <div class="kpi"><span class="l">Filhos</span><span class="v">{{ f.kids }}</span></div>
        <div class="kpi"><span class="l">Registros (30d)</span><span class="v">{{ f.logs30 }}</span></div>
        <div class="kpi"><span class="l">Saldo fechado</span><span class="v">{{ f.closedNet | brl }}</span></div>
        <div class="kpi"><span class="l">Pago</span><span class="v">{{ f.paid | brl }}</span></div>
      </div>
      <div class="grid2">
        <div class="card"><h3>Membros</h3>
          @for (m of members(); track m.uid) { <div class="li"><span class="av sm" style="background:var(--primary)">{{ m.n.charAt(0).toUpperCase() }}</span>
            <div class="grow"><div>{{ m.n }}</div><div class="muted sm">{{ m.e }}</div></div>@if (m.owner) { <span class="badge">Dono</span> }</div> }
        </div>
        <div class="card"><h3>Filhos</h3>
          @for (k of kids(); track k.id) { <div class="li"><span class="av sm" [style.background]="k.c">{{ k.n.charAt(0).toUpperCase() }}</span>
            <div class="grow">{{ k.n }}</div><span class="muted sm">{{ k.routines }} itens de rotina</span></div> }
          @empty { <p class="muted">Nenhum filho cadastrado.</p> }
        </div>
        <div class="card"><h3>Atividade (últimos 14 dias)</h3><app-bar-chart [data]="activity()" [max]="actMax()" unit="" label="Registros por dia" /></div>
        <div class="card"><h3>Convites</h3>
          @for (i of invites(); track i.email) { <div class="li"><div class="grow">{{ i.email }}</div><span class="badge" [class.neg]="i.expiresAt < svc.now()">{{ i.expiresAt < svc.now() ? 'Expirado' : 'Pendente' }}</span></div> }
          @empty { <p class="muted">Sem convites.</p> }
        </div>
      </div>

      <div class="card">
        <h3>Anotação interna do administrador</h3>
        <p class="muted sm">Visível só para administradores. Não aparece para a família.</p>
        <textarea rows="3" maxlength="500" [value]="note() ?? f.note" (input)="note.set(val($event))" aria-label="Anotação"></textarea>
        <div class="row"><button class="btn sm" [disabled]="busy()" (click)="saveNote(f.id)">Salvar anotação</button></div>
      </div>

      <div class="card">
        <h3>{{ f.status === 'suspended' ? 'Reativar família' : 'Suspender família' }}</h3>
        <p class="muted sm">
          @if (f.status === 'suspended') { A família está em somente leitura. Ao reativar, ela volta a editar normalmente. }
          @else { A suspensão deixa a família em somente leitura (ela ainda vê e exporta os dados e pode excluí-los). Use para abuso ou incidente de segurança. }
          O motivo fica no registro de auditoria.
        </p>
        <input type="text" maxlength="200" placeholder="Motivo (obrigatório)" [value]="reason()" (input)="reason.set(val($event))" aria-label="Motivo">
        <div class="row"><button class="btn" [class.danger]="f.status !== 'suspended'" [disabled]="busy() || reason().trim().length < 5" (click)="toggle(f.id, f.status)">
          {{ f.status === 'suspended' ? 'Reativar' : 'Suspender' }}</button></div>
      </div>

      <div class="card"><h3>Histórico de auditoria desta família</h3>
        @for (a of audit(); track a.id) { <div class="li"><div class="grow"><b>{{ a.action }}</b> <span class="muted sm">{{ a.detail }}</span></div><span class="muted sm">{{ a.byEmail }} · {{ dtt(a.at) }}</span></div> }
        @empty { <p class="muted">Nenhuma ação administrativa registrada.</p> }
      </div>
    } @else { <div class="card empty"><h2>Família não encontrada</h2></div> }
  `,
})
export class AdminFamilyComponent {
  protected readonly svc = inject(AdminDataService);
  private readonly toast = inject(ToastService);
  readonly id = input.required<string>();
  protected readonly dt = dt;
  protected readonly dtt = dtt;
  protected readonly ago = (t: number | null) => ago(t, this.svc.now());
  protected readonly health = HEALTH_LABEL;
  protected readonly val = inputValue;
  protected readonly note = signal<string | null>(null);
  protected readonly reason = signal('');
  protected readonly busy = signal(false);

  protected readonly fam = computed(() => this.svc.rows().find((r) => r.id === this.id()));
  private readonly d = computed(() => this.svc.data());
  protected readonly members = computed(() => this.d()?.households.find((h) => h.id === this.id())?.members ?? []);
  protected readonly kids = computed(() => this.d()?.kids.filter((k) => k.hid === this.id()) ?? []);
  protected readonly invites = computed(() => this.d()?.invites.filter((i) => i.hid === this.id()) ?? []);
  protected readonly audit = computed(() => this.d()?.audit.filter((a) => a.target === this.id()) ?? []);
  protected readonly activity = computed(() => {
    const logs = this.d()?.logs.filter((l) => l.hid === this.id()) ?? [];
    const per = new Map<string, number>();
    logs.forEach((l) => per.set(l.date, (per.get(l.date) ?? 0) + 1));
    return Array.from({ length: 14 }, (_, i) => {
      const day = new Date(this.svc.now() - (13 - i) * 86400000).toISOString().slice(0, 10);
      return { l: day.slice(8), v: per.get(day) ?? 0 };
    });
  });
  protected readonly actMax = computed(() => Math.max(2, ...this.activity().map((x) => x.v)));

  protected async saveNote(id: string) { await this.run(() => this.svc.setNote(id, this.note() ?? ''), 'Anotação salva.'); }
  protected async toggle(id: string, st: 'active' | 'suspended') {
    await this.run(async () => { await this.svc.setStatus(id, st === 'suspended' ? 'active' : 'suspended', this.reason().trim()); this.reason.set(''); },
      st === 'suspended' ? 'Família reativada.' : 'Família suspensa.');
  }
  private async run(fn: () => Promise<void>, ok: string) {
    this.busy.set(true);
    try { await fn(); this.toast.ok(ok); } catch { this.toast.error('Não foi possível salvar. Verifique sua permissão.'); }
    finally { this.busy.set(false); }
  }
}
