import { Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BrlPipe } from '../core/brl.pipe';
import { actCounts, amounts, getLog, inVacation, itemStats, itemsOfDay, resolveMonth, routineOn, streakInfo, streakLabel } from '../core/calc';
import { monthLabel, ymd } from '../core/date-utils';
import { StoreService } from '../core/store.service';
import { ViewState } from '../core/view-state';
import { KidAccessComponent } from './kid-access';
import { PrintRoutineComponent } from '../ui/print-routine';
import { BarChartComponent } from '../ui/bar-chart';
import { IconComponent } from '../ui/icon';
import { LineChartComponent } from '../ui/line-chart';
import { MonthNavComponent } from '../ui/month-nav';
import { RingComponent } from '../ui/ring';

@Component({
  imports: [BrlPipe, RouterLink, BarChartComponent, LineChartComponent, MonthNavComponent, RingComponent, IconComponent, KidAccessComponent, PrintRoutineComponent],
  template: `
    @if (kid(); as k) {
      <div class="page-h">
        <h2>Visão do mês · {{ label() }} @if (res().closed) { <span class="badge pos">Fechado</span> }</h2>
        <app-month-nav />
      </div>

      <div class="kpis">
        <div class="kpi ring">
          <app-ring [value]="m().pct" [size]="70" [color]="k.c" />
          <div><span class="l">Rotina cumprida</span><div class="d">{{ m().D }} de {{ m().P }} tarefas</div></div>
        </div>
        <div class="kpi"><span class="l">Dias 100%</span><span class="v">{{ m().full }}</span><span class="d">dias com tudo feito</span></div>
        <div class="kpi"><span class="l">Sequência atual</span><span class="v"><app-icon name="zap" [size]="22" /> {{ streakTxt() }}</span><span class="d">dias seguidos</span></div>
        <div class="kpi"><span class="l">Ganhos</span><span class="v pos">{{ m().E | brl }}</span><span class="d">+ bônus {{ m().B | brl }}</span></div>
        <div class="kpi"><span class="l">Descontos</span><span class="v neg">{{ m().X | brl }}</span></div>
        <div class="kpi hl"><span class="l">Saldo do mês</span><span class="v">{{ m().net | brl }}</span></div>
      </div>

      <div class="grid2">
        <div class="card">
          <h3>Rotina cumprida por dia</h3>
          <app-bar-chart [data]="bars()" [color]="k.c" label="Rotina cumprida por dia" />
        </div>
        <div class="card">
          <h3>Saldo acumulado no mês</h3>
          <app-line-chart [data]="line()" [color]="k.c" label="Saldo acumulado" />
        </div>

        <div class="card">
          <h3>Hoje</h3>
          @if (today().total) {
            <div class="row" style="margin-top:0"><b>{{ today().done }}/{{ today().total }}</b><span class="muted">tarefas feitas</span>
              <span class="grow"></span><span class="badge pos">{{ today().earn | brl }}</span><span class="badge neg">−{{ today().pen | brl }}</span></div>
            <div class="bar"><span [style.width.%]="today().pct" [style.background]="k.c"></span></div>
            @for (x of today().pending; track x.id) {
              <div class="act"><span class="muted sm" style="min-width:44px">{{ x.h }}</span><span class="n">{{ x.n }}</span></div>
            } @empty { <p class="pos" style="margin-bottom:0"><app-icon name="check" /> Tudo feito hoje!</p> }
          } @else { <p class="muted">Sem tarefas planejadas para hoje.</p> }
          <div class="row"><a class="btn sm" routerLink="../hoje">Abrir checklist</a></div>
        </div>

        <div class="card">
          <h3>Atividades do mês</h3>
          @for (a of acts(); track a.id) {
            <div class="act"><span class="n">{{ a.n }}</span><span class="badge">{{ a.count }}×</span>
              <b [class]="a.t === 'p' ? 'pos' : 'neg'">{{ a.t === 'p' ? '+' : '−' }}{{ a.count * a.v | brl }}</b></div>
          } @empty { <p class="muted">Nenhuma atividade registrada neste mês.</p> }
        </div>

        <div class="card">
          <h3>Pontos de atenção — tarefas menos cumpridas</h3>
          @for (s of attention(); track s.id) {
            <div class="hrow">
              <span class="sm"><span class="muted">{{ s.h }}</span> {{ s.n }}</span>
              <div class="bar"><span [style.width.%]="s.pct" [style.background]="s.pct < 50 ? 'var(--neg)' : 'var(--warn)'"></span></div>
              <b>{{ s.pct }}%</b>
            </div>
          } @empty { <p class="muted">Sem dados suficientes ou tudo em dia. 🎉</p> }
        </div>
        <div class="card">
          <b>Imprimir rotina</b>
          <p class="mut">Gera uma folha com a rotina {{ vac() ? 'de férias' : 'escolar' }} de {{ k.n }} para imprimir ou salvar em PDF. Cada tarefa vem com um quadradinho para marcar.</p>
          <label class="chk"><input type="checkbox" [checked]="withActs()" (change)="withActs.set($any($event.target).checked)"> Incluir práticas remuneradas e puníveis</label>
          <div class="row"><button class="btn primary" (click)="print()">Imprimir ou salvar PDF</button></div>
        </div>
        <app-kid-access [kid]="k" />
        <app-print-routine [kid]="k" [routine]="routine()" [label]="vac() ? 'Férias' : ''" [acts]="withActs() ? store.state().acts : []" />
      </div>
    }
  `,
})
export class KidDashboardComponent {
  protected readonly store = inject(StoreService);
  private readonly view = inject(ViewState);
  readonly id = input.required<string>();
  protected readonly label = () => monthLabel(this.view.month());
  private readonly today$ = ymd(new Date());

  protected readonly withActs = signal(true);
  protected readonly vac = computed(() => { const k = this.kid(); return !!k && inVacation(k, this.today$); });
  protected readonly routine = computed(() => { const k = this.kid(); return k ? routineOn(k, this.today$) : []; });

  /** Marca a página como "em impressão" para esconder o resto e imprime só a folha. */
  protected print() {
    const root = document.documentElement;
    root.classList.add('printing');
    window.addEventListener('afterprint', () => root.classList.remove('printing'), { once: true });
    window.print();
  }

  protected readonly kid = computed(() => this.store.state().kids.find((k) => k.id === this.id()));
  protected readonly res = computed(() => resolveMonth(this.store.state(), this.kid()!, this.view.month(), this.today$));
  protected readonly m = computed(() => this.res().m);
  protected readonly streakTxt = computed(() => streakLabel(streakInfo(this.store.state(), this.kid()!, this.today$)));
  protected readonly bars = computed(() => this.m().series.map((p) => ({ l: p.d.slice(8), v: p.future ? null : p.pct })));
  protected readonly line = computed(() => this.m().series.map((p) => ({ l: p.d.slice(8) + '/' + p.d.slice(5, 7), v: p.cum })));
  protected readonly attention = computed(() =>
    itemStats(this.store.state(), this.kid()!, this.view.month(), this.today$).filter((s) => s.pct < 100).slice(0, 5));
  protected readonly acts = computed(() => this.res().closed?.byAct ?? actCounts(this.store.state().acts, this.m()));
  protected readonly today = computed(() => {
    const s = this.store.state(), k = this.kid()!;
    const it = itemsOfDay(k, this.today$), l = getLog(s, k.id, this.today$);
    const done = it.filter((x) => l.r[x.id]).length, [earn, pen] = amounts(l, s.acts);
    return { total: it.length, done, pct: it.length ? Math.round((done / it.length) * 100) : 0, earn, pen, pending: it.filter((x) => !l.r[x.id]).slice(0, 4) };
  });
}
