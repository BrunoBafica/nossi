import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AdminDataService } from '../../core/admin-data.service';
import { HEALTH_LABEL, Health } from '../../core/admin-metrics';
import { BrlPipe } from '../../core/brl.pipe';
import { BarChartComponent } from '../../ui/bar-chart';
import { LineChartComponent } from '../../ui/line-chart';
import { RingComponent } from '../../ui/ring';
import { ago, delta } from './fmt';

const COLORS: Record<Health, string> = { active: '#12805c', new: '#4f46e5', idle: '#d97706', dormant: '#b42318', empty: '#98a2b3' };

@Component({
  imports: [RouterLink, BrlPipe, BarChartComponent, LineChartComponent, RingComponent],
  template: `
    <div class="page-h"><div><h1>Visão geral do sistema</h1><div class="sub">Todas as famílias, usuários e atividade</div></div></div>
    @if (o(); as o) {
      <div class="kpis">
        <div class="kpi hl"><span class="l">Famílias</span><span class="v">{{ o.families }}</span><span class="d">{{ o.new30 }} novas em 30 dias ({{ delta(o.new30, o.newPrev30) }})</span></div>
        <div class="kpi"><span class="l">Usuários</span><span class="v">{{ o.users }}</span><span class="d">média de {{ o.avgMembers }} por família</span></div>
        <div class="kpi"><span class="l">Filhos cadastrados</span><span class="v">{{ o.kids }}</span><span class="d">média de {{ o.avgKids }} por família</span></div>
        <div class="kpi"><span class="l">Ativas (7 dias)</span><span class="v">{{ o.byHealth.active }}</span><span class="d">{{ activePct() }}% das famílias</span></div>
        <div class="kpi"><span class="l">Registros (30 dias)</span><span class="v">{{ o.logs30 }}</span><span class="d">dias de rotina lançados</span></div>
        <div class="kpi"><span class="l">Convites pendentes</span><span class="v">{{ o.pendingInvites }}</span><span class="d">{{ o.expiredInvites }} expirados</span></div>
        <div class="kpi"><span class="l">Pago em mesadas</span><span class="v">{{ o.paidTotal | brl }}</span><span class="d">saldo fechado {{ o.closedNetTotal | brl }}</span></div>
        <div class="kpi"><span class="l">Suspensas</span><span class="v" [class.neg]="o.suspended">{{ o.suspended }}</span><span class="d">somente leitura</span></div>
      </div>

      @if (alerts().length) {
        <div class="card"><h3>Pontos de atenção</h3>
          @for (a of alerts(); track a.t) { <div class="li"><span class="badge" [class.neg]="a.bad">{{ a.n }}</span><div class="grow">{{ a.t }}</div>
            <a class="btn sm" [routerLink]="a.link" [queryParams]="a.q">Ver</a></div> }
        </div>
      }

      <div class="grid2">
        <div class="card"><h3>Atividade — registros por dia (30 dias)</h3><app-line-chart [data]="o.logsPerDay" label="Registros por dia" /></div>
        <div class="card"><h3>Novas famílias por mês</h3><app-bar-chart [data]="o.perMonth" [max]="maxMonth()" unit="" label="Novas famílias por mês" /></div>
        <div class="card">
          <h3>Saúde da base</h3>
          <div class="hbar" role="img" aria-label="Distribuição por situação">
            @for (h of health(); track h.k) { @if (h.v) { <i [style.flex]="h.v" [style.background]="h.c" [title]="h.l + ': ' + h.v"></i> } }
          </div>
          @for (h of health(); track h.k) {
            <div class="li"><i class="dot" [style.background]="h.c"></i><div class="grow">{{ h.l }}</div><b>{{ h.v }}</b>
              <a class="btn sm" routerLink="/admin/familias" [queryParams]="{ saude: h.k }">Ver</a></div>
          }
        </div>
        <div class="card"><h3>Filhos por família</h3><app-bar-chart [data]="o.kidsDist" [max]="maxKids()" unit="" label="Filhos por família" />
          <div class="center-t"><app-ring [value]="activePct()" [size]="84" color="#12805c" /><div class="muted sm">Engajamento (ativas em 7 dias)</div></div></div>
        <div class="card"><h3>Mais ativas (30 dias)</h3>
          @for (r of o.topActive; track r.id) { <div class="li"><a class="grow" [routerLink]="['/admin/familias', r.id]">{{ r.name }}</a><span class="muted sm">{{ r.logs30 }} registros</span></div> }
          @empty { <p class="muted">Sem atividade recente.</p> }
        </div>
        <div class="card"><h3>Cadastradas recentemente</h3>
          @for (r of o.recent; track r.id) { <div class="li"><a class="grow" [routerLink]="['/admin/familias', r.id]">{{ r.name }}</a><span class="muted sm">{{ ago(r.createdAt) }}</span></div> }
        </div>
      </div>
    }
  `,
})
export class AdminOverviewComponent {
  private readonly svc = inject(AdminDataService);
  protected readonly o = this.svc.overview;
  protected readonly delta = delta;
  protected readonly ago = (t: number) => ago(t, this.svc.now());
  protected readonly activePct = computed(() => { const o = this.o(); return o && o.families ? Math.round((o.byHealth.active / o.families) * 100) : 0; });
  protected readonly maxMonth = computed(() => Math.max(4, ...(this.o()?.perMonth.map((x) => x.v) ?? [0])));
  protected readonly maxKids = computed(() => Math.max(4, ...(this.o()?.kidsDist.map((x) => x.v) ?? [0])));
  protected readonly health = computed(() => {
    const o = this.o();
    return (['active', 'new', 'idle', 'dormant', 'empty'] as Health[]).map((k) => ({ k, l: HEALTH_LABEL[k], c: COLORS[k], v: o?.byHealth[k] ?? 0 }));
  });
  protected readonly alerts = computed(() => {
    const o = this.o();
    if (!o) return [];
    const l: { n: number; t: string; bad: boolean; link: string; q?: Record<string, string> }[] = [];
    if (o.byHealth.dormant) l.push({ n: o.byHealth.dormant, t: 'famílias inativas há mais de 30 dias', bad: true, link: '/admin/familias', q: { saude: 'dormant' } });
    if (o.byHealth.empty) l.push({ n: o.byHealth.empty, t: 'famílias que ainda não cadastraram nenhum filho (onboarding incompleto)', bad: false, link: '/admin/familias', q: { saude: 'empty' } });
    if (o.expiredInvites) l.push({ n: o.expiredInvites, t: 'convites expirados sem resposta', bad: false, link: '/admin/convites' });
    if (o.suspended) l.push({ n: o.suspended, t: 'famílias suspensas', bad: true, link: '/admin/familias', q: { saude: 'suspended' } });
    return l;
  });
}
