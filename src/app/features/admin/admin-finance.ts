import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AdminDataService } from '../../core/admin-data.service';
import { financeByMonth } from '../../core/admin-metrics';
import { BrlPipe } from '../../core/brl.pipe';
import { BarChartComponent } from '../../ui/bar-chart';

@Component({
  imports: [RouterLink, BrlPipe, BarChartComponent],
  template: `
    <div class="page-h"><div><h1>Financeiro agregado</h1><div class="sub">Mesadas fechadas e pagamentos registrados pelas famílias (valores informativos — o Nossi não movimenta dinheiro)</div></div></div>
    <div class="kpis">
      <div class="kpi hl"><span class="l">Saldo fechado (total)</span><span class="v">{{ o()?.closedNetTotal ?? 0 | brl }}</span></div>
      <div class="kpi"><span class="l">Pago às crianças</span><span class="v">{{ o()?.paidTotal ?? 0 | brl }}</span></div>
      <div class="kpi"><span class="l">A pagar (em aberto)</span><span class="v">{{ (o()?.closedNetTotal ?? 0) - (o()?.paidTotal ?? 0) | brl }}</span></div>
      <div class="kpi"><span class="l">Pagamentos</span><span class="v">{{ count() }}</span></div>
    </div>
    <div class="grid2">
      <div class="card"><h3>Saldo fechado por mês (R$)</h3><app-bar-chart [data]="closed()" [max]="maxC()" unit="" label="Saldo fechado por mês" /></div>
      <div class="card"><h3>Pagamentos por mês (R$)</h3><app-bar-chart [data]="paid()" [max]="maxP()" unit="" color="#12805c" label="Pagamentos por mês" /></div>
    </div>
    <div class="card"><h3>Famílias com mais valores pagos</h3>
      @for (r of top(); track r.id) { <div class="li"><a class="grow" [routerLink]="['/admin/familias', r.id]">{{ r.name }}</a><b>{{ r.paid | brl }}</b></div> }
      @empty { <p class="muted">Sem pagamentos registrados.</p> }
    </div>
  `,
})
export class AdminFinanceComponent {
  private readonly svc = inject(AdminDataService);
  protected readonly o = this.svc.overview;
  private readonly by = computed(() => { const d = this.svc.data(); return d ? financeByMonth(d) : []; });
  protected readonly count = computed(() => this.svc.data()?.payments.length ?? 0);
  protected readonly closed = computed(() => this.by().map((x) => ({ l: x.m.slice(5) + '/' + x.m.slice(2, 4), v: Math.round(x.net / 100) })));
  protected readonly paid = computed(() => this.by().map((x) => ({ l: x.m.slice(5) + '/' + x.m.slice(2, 4), v: Math.round(x.paid / 100) })));
  protected readonly maxC = computed(() => Math.max(10, ...this.closed().map((x) => x.v)));
  protected readonly maxP = computed(() => Math.max(10, ...this.paid().map((x) => x.v)));
  protected readonly top = computed(() => [...this.svc.rows()].filter((r) => r.paid > 0).sort((a, b) => b.paid - a.paid).slice(0, 10));
}
