import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BrlPipe } from '../core/brl.pipe';
import { AuthService } from '../core/auth.service';
import { resolveMonth, streakInfo, streakLabel } from '../core/calc';
import { monthLabel, ymd } from '../core/date-utils';
import { StoreService } from '../core/store.service';
import { ViewState } from '../core/view-state';
import { BarChartComponent } from '../ui/bar-chart';
import { IconComponent } from '../ui/icon';
import { MonthNavComponent } from '../ui/month-nav';
import { RingComponent } from '../ui/ring';

@Component({
  imports: [BrlPipe, RouterLink, BarChartComponent, IconComponent, MonthNavComponent, RingComponent],
  template: `
    <section class="hero-banner">
      <div class="hb-main">
        <span class="hb-eyebrow">{{ greeting() }}, {{ first() }}</span>
        <h1>@if (rows().length) { {{ avgPct() }}% da rotina cumprida } @else { Vamos começar a rotina? }</h1>
        <p>{{ monthTxt() }}@if (rows().length) { · {{ rows().length }} {{ rows().length === 1 ? 'filho acompanhado' : 'filhos acompanhados' }} } @else { · cadastre o primeiro filho para ver os resultados aqui }</p>
        <div class="hb-nav"><app-month-nav /></div>
      </div>
      @if (rows().length) {
        <div class="hb-side">
          <div class="hb-stats">
            <div><span>Saldo da família</span><b>{{ total().net | brl }}</b></div>
            <div><span>Dias 100%</span><b>{{ total().full }}</b></div>
          </div>
          <app-ring class="banner-ring" [value]="avgPct()" [size]="92" color="#fff" />
        </div>
      }
    </section>

    @if (!rows().length) {
      <div class="card empty">
        <h2>Comece adicionando um filho</h2>
        <p class="muted">Cada filho tem rotina, atividades e resultado mensal próprios.</p>
        <div class="row"><a class="btn primary" routerLink="/novo"><app-icon name="plus" /> Adicionar filho</a></div>
      </div>
    } @else {
      <div class="kpis">
        <div class="kpi hl"><span class="l">Saldo da família</span><span class="v">{{ total().net | brl }}</span><span class="d">ganhos + bônus − descontos</span></div>
        <div class="kpi"><span class="l">Rotina média</span><span class="v">{{ avgPct() }}%</span><span class="d">das tarefas até hoje</span></div>
        <div class="kpi"><span class="l">Dias 100%</span><span class="v">{{ total().full }}</span><span class="d">somando todos os filhos</span></div>
        <div class="kpi"><span class="l">Ganhos</span><span class="v pos">{{ total().E + total().B | brl }}</span><span class="d">com bônus de {{ total().B | brl }}</span></div>
        <div class="kpi"><span class="l">Descontos</span><span class="v neg">{{ total().X | brl }}</span><span class="d">puníveis registrados</span></div>
      </div>

      <div class="kids-grid">
        @for (r of rows(); track r.kid.id) {
          <a class="card kid-card" [routerLink]="['/filho', r.kid.id, 'painel']" style="text-decoration:none;color:inherit;display:block">
            <div class="kid-top">
              <span class="av" [style.background]="r.kid.c">{{ r.kid.n.charAt(0).toUpperCase() }}</span>
              <div class="grow"><div class="nm">{{ r.kid.n }}</div>
                <span class="badge" [class.pos]="r.streak.n > 0"><app-icon name="zap" [size]="12" /> {{ label(r.streak) }} {{ r.streak.n === 1 ? 'dia' : 'dias' }} seguidos</span>
                @if (r.closed) { <span class="badge pos" style="margin-left:4px">Mês fechado</span> }
              </div>
              <app-ring [value]="r.m.pct" [size]="64" [color]="r.kid.c" />
            </div>
            <app-bar-chart [data]="r.bars" [color]="r.kid.c" [height]="90" label="Rotina dos últimos dias" />
            <div class="stats">
              <div>Ganhos<b class="pos">{{ r.m.E + r.m.B | brl }}</b></div>
              <div>Descontos<b class="neg">{{ r.m.X | brl }}</b></div>
              <div>Saldo<b>{{ r.m.net | brl }}</b></div>
            </div>
          </a>
        }
      </div>

      <div class="card">
        <h3>Comparativo do mês — cumprimento da rotina</h3>
        @for (r of rows(); track r.kid.id) {
          <div class="hrow">
            <span><span class="av sm" [style.background]="r.kid.c">{{ r.kid.n.charAt(0).toUpperCase() }}</span> {{ r.kid.n }}</span>
            <div class="bar"><span [style.width.%]="r.m.pct" [style.background]="r.kid.c"></span></div>
            <b>{{ r.m.pct }}%</b>
          </div>
        }
      </div>
    }
  `,
})
export class OverviewComponent {
  private readonly store = inject(StoreService);
  private readonly view = inject(ViewState);
  private readonly auth = inject(AuthService);
  protected readonly greeting = () => { const h = new Date().getHours(); return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'; };
  protected readonly first = () => (this.auth.user()?.displayName ?? '').split(' ')[0] || 'tudo bem';
  protected readonly label = streakLabel;
  protected readonly monthTxt = () => monthLabel(this.view.month());

  protected readonly rows = computed(() => {
    const s = this.store.state(), today = ymd(new Date());
    return s.kids.map((kid) => {
      const { m, closed } = resolveMonth(s, kid, this.view.month(), today);
      const bars = m.series.filter((p) => !p.future).slice(-14).map((p) => ({ l: p.d.slice(8), v: p.pct }));
      return { kid, m, bars, closed: !!closed, streak: streakInfo(s, kid, today) };
    });
  });
  protected readonly total = computed(() => this.rows().reduce(
    (t, r) => ({ net: t.net + r.m.net, E: t.E + r.m.E, B: t.B + r.m.B, X: t.X + r.m.X, full: t.full + r.m.full }),
    { net: 0, E: 0, B: 0, X: 0, full: 0 }));
  protected readonly avgPct = computed(() => {
    const r = this.rows().filter((x) => x.m.P > 0);
    return r.length ? Math.round(r.reduce((a, x) => a + x.m.pct, 0) / r.length) : 0;
  });
}
