import { Component, computed, inject, input } from '@angular/core';
import { BrlPipe } from '../core/brl.pipe';
import { INVEST_PCT, TITHE_PCT, actCounts, resolveMonth, splitNet } from '../core/calc';
import { DS } from '../core/constants';
import { buildCsv, downloadText } from '../core/csv';
import { fmtD, weekday, ymd } from '../core/date-utils';
import { FamilyService } from '../core/family.service';
import { StoreService } from '../core/store.service';
import { ViewState } from '../core/view-state';
import { IconComponent } from '../ui/icon';
import { MonthNavComponent } from '../ui/month-nav';

@Component({
  imports: [BrlPipe, IconComponent, MonthNavComponent],
  template: `
    @if (kid(); as k) {
      <div class="page-h">
        <h2>Relatório do mês @if (closed(); as c) { <span class="badge pos">🔒 Fechado em {{ closedOn() }}</span> }</h2>
        <div class="row" style="margin:0">
          <app-month-nav />
          <button class="btn sm" (click)="exportCsv(k.n)"><app-icon name="download" [size]="14" /> Exportar CSV</button>
          @if (closed()) {
            @if (family.isOwner()) { <button class="btn sm" (click)="reopen(k.id)">Reabrir mês</button> }
          } @else {
            <button class="btn sm primary" (click)="close(k.id)"><app-icon name="check" [size]="14" /> Fechar mês</button>
          }
        </div>
      </div>
      @if (closed()) { <div class="note">🔒 <span>Valores <b>congelados</b> no fechamento: mudar atividades, valores ou a rotina depois não altera este mês.</span></div> }
      <div class="kpis">
        <div class="kpi"><span class="l">Rotina cumprida</span><span class="v">{{ m().pct }}%</span></div>
        <div class="kpi"><span class="l">Dias 100%</span><span class="v">{{ m().full }}</span></div>
        <div class="kpi"><span class="l">Ganhos</span><span class="v pos">{{ m().E | brl }}</span></div>
        <div class="kpi"><span class="l">Bônus</span><span class="v pos">{{ m().B | brl }}</span></div>
        <div class="kpi"><span class="l">Descontos</span><span class="v neg">{{ m().X | brl }}</span></div>
        <div class="kpi hl"><span class="l">Saldo do mês</span><span class="v">{{ m().net | brl }}</span></div>
      </div>
      <div class="card edu">
        <h3>Educação financeira @if (!closed()) { <span class="badge">previsão</span> }</h3>
        <p class="muted sm">Do saldo do mês, {{ investPct }}% vai para investir e {{ tithePct }}% para o dízimo.</p>
        <div class="kpis">
          <div class="kpi"><span class="l">Investir ({{ investPct }}%)</span><span class="v pos">{{ split().invest | brl }}</span></div>
          <div class="kpi"><span class="l">Dízimo ({{ tithePct }}%)</span><span class="v pos">{{ split().tithe | brl }}</span></div>
          <div class="kpi hl"><span class="l">Fica livre</span><span class="v">{{ split().free | brl }}</span></div>
        </div>
      </div>
      @if (byAct().length) {
        <div class="card sc"><h3>Por atividade</h3><table>
          @for (a of byAct(); track a.id) {
            <tr><td>{{ a.n }}</td><td>{{ a.count }}×</td>
              <td [class]="a.t === 'p' ? 'pos' : 'neg'">{{ a.t === 'p' ? '+' : '−' }}{{ a.count * a.v | brl }}</td></tr>
          }
        </table></div>
      }
      <div class="card sc"><h3>Dia a dia</h3><table>
        <tr><th>Dia</th><th>Rotina</th><th>Ganhos</th><th>Desc.</th></tr>
        @for (r of m().rows; track r.d) {
          <tr><td>{{ ds[wd(r.d)] }} {{ fmt(r.d) }}</td><td>{{ r.done }}/{{ r.pl }}</td>
            <td class="pos">{{ r.e | brl }}</td><td class="neg">{{ r.p | brl }}</td></tr>
        } @empty { <tr><td colspan="4" class="muted">Sem registros.</td></tr> }
      </table></div>
    }
  `,
})
export class KidMonthComponent {
  private readonly store = inject(StoreService);
  private readonly view = inject(ViewState);
  protected readonly family = inject(FamilyService);
  readonly id = input.required<string>();
  protected readonly ds = DS;
  protected readonly wd = weekday;
  protected readonly fmt = fmtD;
  protected readonly kid = computed(() => this.store.state().kids.find((k) => k.id === this.id()));
  private readonly res = computed(() => resolveMonth(this.store.state(), this.kid()!, this.view.month(), ymd(new Date())));
  protected readonly m = computed(() => this.res().m);
  protected readonly closed = computed(() => this.res().closed);
  protected readonly investPct = INVEST_PCT;
  protected readonly tithePct = TITHE_PCT;
  protected readonly split = computed(() => splitNet(this.m().net));
  protected readonly closedOn = computed(() => { const c = this.closed(); return c ? new Date(c.closedAt).toLocaleDateString('pt-BR') : ''; });
  protected readonly byAct = computed(() => this.closed()?.byAct ?? actCounts(this.store.state().acts, this.m()));

  protected exportCsv(name: string) { downloadText(`rotina-${name}-${this.view.month()}.csv`, buildCsv(this.kid()!, this.m())); }

  protected close(kidId: string) {
    const current = ymd(new Date()).slice(0, 7);
    const month = this.view.month();
    if (month > current) { alert('Não é possível fechar um mês futuro.'); return; }
    const msg = month === current ? 'O mês ainda não terminou. Fechar agora congela os valores atuais.\n\nFechar mesmo assim?' : 'Fechar o mês congela os valores e bloqueia novas edições nele.\n\nContinuar?';
    if (confirm(msg)) this.store.closeMonth(kidId, month);
  }
  protected reopen(kidId: string) {
    if (confirm('Reabrir o mês permite editar os registros e recalcula os valores. Continuar?')) this.store.reopenMonth(kidId, this.view.month());
  }
}
