import { Component, computed, inject, signal } from '@angular/core';
import { BrlPipe } from '../core/brl.pipe';
import { AuthService } from '../core/auth.service';
import {
  INVEST_PCT, TITHE_PCT, actCounts, amounts, getLog, itemsOfDay, ledger, monthSeps, montante, resolveMonth, separationId,
  splitNet, streakInfo, streakLabel,
} from '../core/calc';
import { childAuthMessage } from '../core/child';
import { DN, DS } from '../core/constants';
import { fmtD, monthLabel, shiftDay, weekday, ymd } from '../core/date-utils';
import { ViewerService } from '../core/viewer.service';
import { AuthShellComponent } from '../ui/auth-shell';
import { IconComponent } from '../ui/icon';

type Tab = 'hoje' | 'semana' | 'resumo' | 'meses';

/** Tela do filho: entra com código + PIN e vê a própria rotina e o dinheiro. Só marca as tarefas de hoje. */
@Component({
  selector: 'app-child-app',
  imports: [BrlPipe, IconComponent, AuthShellComponent],
  template: `
    @if (!auth.isChild()) {
      <app-auth-shell [step]="0">
        <div class="card">
          <h1>Entrar no meu painel</h1>
          <p class="muted" style="margin:4px 0 0">Use o código e o PIN que sua família te deu.</p>
          <label class="fld"><span class="lbl">Código</span>
            <span class="inp"><app-icon name="user" [size]="16" />
              <input type="text" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="ex.: k7m2q9x4tw"
                [value]="code()" (input)="code.set(val($event))" (keyup.enter)="submit()"></span></label>
          <label class="fld"><span class="lbl">PIN</span>
            <span class="inp"><app-icon name="shield" [size]="16" />
              <input type="password" inputmode="numeric" autocomplete="current-password" maxlength="6" placeholder="6 números"
                [value]="pin()" (input)="pin.set(val($event))" (keyup.enter)="submit()"></span></label>
          @if (error()) { <div class="alert" role="alert" style="margin:12px 0 0">{{ error() }}</div> }
          <button class="btn primary block" style="margin-top:16px" [disabled]="busy() || !code().trim() || pin().length < 6" (click)="submit()">
            @if (busy()) { <span class="spin"></span> } Entrar
          </button>
          <p class="muted sm center-t" style="margin:16px 0 0">Você é pai ou mãe? <a class="link" href="/">Entrar como responsável</a></p>
        </div>
      </app-auth-shell>
    } @else {
      <div class="child-wrap">
        @switch (viewer.status()) {
          @case ('revoked') {
            <div class="card"><h1>Acesso desativado</h1>
              <p class="muted">Peça para sua família gerar um novo acesso para você.</p>
              <button class="btn" (click)="auth.logout()">Sair</button></div>
          }
          @case ('error') {
            <div class="card"><h1>Não deu para carregar</h1>
              <p class="muted">Verifique a internet e tente de novo.</p>
              <button class="btn" (click)="auth.logout()">Sair</button></div>
          }
          @default {
            @if (viewer.kid(); as k) {
              <section class="kid-banner" [style.background]="grad(k.c)">
                <span class="av lg glass">{{ k.n.charAt(0).toUpperCase() }}</span>
                <div><h1>Oi, {{ k.n }}!</h1><div class="sub">{{ vac() ? 'Férias · ' : '' }}{{ dn[wd(today)] }} · {{ streakText() }}</div></div>
                <button class="btn sm" style="margin-left:auto" (click)="auth.logout()">Sair</button>
              </section>
              <nav class="tabs" aria-label="Seções">
                @for (t of tabs; track t.id) { <button type="button" class="tab" [class.on]="tab() === t.id" (click)="tab.set(t.id)">{{ t.n }}</button> }
              </nav>

              @switch (tab()) {
                @case ('hoje') {
                  <div class="kpis">
                    <div class="kpi"><span class="l">Rotina de hoje</span><span class="v">{{ pct() }}%</span><span class="d">{{ done() }} de {{ items().length }} tarefas</span></div>
                    <div class="kpi"><span class="l">Ganhou hoje</span><span class="v pos">{{ totals()[0] | brl }}</span></div>
                    <div class="kpi"><span class="l">Perdeu hoje</span><span class="v neg">{{ totals()[1] | brl }}</span></div>
                  </div>
                  <div class="card">
                    <h3>Minhas tarefas de hoje</h3>
                    @if (closedToday()) { <p class="muted sm">Este mês já foi fechado, então não dá mais para marcar.</p> }
                    @for (i of items(); track i.id) {
                      <label class="chk" [class.dis]="closedToday()">
                        <input type="checkbox" [checked]="!!log().r[i.id]" [disabled]="closedToday() || busyId() === i.id" (change)="toggle(i.id)">
                        <span><b>{{ i.h }}</b> {{ i.n }}</span>
                      </label>
                    } @empty { <p class="muted">Nenhuma tarefa hoje. Aproveite!</p> }
                    @if (error()) { <div class="alert" role="alert">{{ error() }}</div> }
                  </div>
                  <p class="muted sm">Quem confere e dá os pontos extras e descontos são seus pais.</p>
                }
                @case ('semana') {
                  @for (d of week(); track d.d) {
                    <div class="card" [class.today]="d.d === today">
                      <h3>{{ dn[wd(d.d)] }} <span class="muted sm">{{ fmt(d.d) }}</span></h3>
                      @for (i of d.items; track i.id) {
                        <div class="wk"><span class="wk-ic" [class.ok]="d.log.r[i.id]">{{ d.log.r[i.id] ? '✓' : (d.d < today ? '–' : '') }}</span><b>{{ i.h }}</b> {{ i.n }}</div>
                      } @empty { <p class="muted sm">Sem tarefas.</p> }
                    </div>
                  }
                }
                @case ('resumo') {
                  <div class="kpis">
                    <div class="kpi hl"><span class="l">Tenho a receber</span><span class="v">{{ led().due | brl }}</span><span class="d">meses fechados − o que já recebi</span></div>
                    <div class="kpi"><span class="l">Já recebi</span><span class="v">{{ led().paid | brl }}</span></div>
                    <div class="kpi"><span class="l">Ganhei no total</span><span class="v pos">{{ mont().earned | brl }}</span><span class="d">{{ mont().months }} {{ mont().months === 1 ? 'mês fechado' : 'meses fechados' }}</span></div>
                  </div>
                  <div class="card edu">
                    <h3>Meu dinheiro com propósito</h3>
                    <p class="muted sm">De cada mês, {{ investPct }}% é para investir e {{ tithePct }}% para o dízimo.</p>
                    <div class="kpis">
                      <div class="kpi"><span class="l">Já guardei</span><span class="v pos">{{ mont().saved | brl }}</span><span class="d">falta guardar {{ mont().toSave | brl }}</span></div>
                      <div class="kpi"><span class="l">Já dizimei</span><span class="v pos">{{ mont().tithed | brl }}</span><span class="d">falta dizimar {{ mont().toTithe | brl }}</span></div>
                      <div class="kpi"><span class="l">Livre para gastar</span><span class="v">{{ mont().free | brl }}</span></div>
                    </div>
                    <p class="muted sm">Neste mês (previsão): investir {{ curSplit().invest | brl }} · dízimo {{ curSplit().tithe | brl }}</p>
                  </div>
                  <div class="card sc">
                    <h3>O que já recebi</h3>
                    <table>
                      @for (p of payments(); track p.id) { <tr><td>{{ fmt(p.date) }}</td><td>{{ p.note }}</td><td class="pos">{{ p.amount | brl }}</td></tr> }
                      @empty { <tr><td class="muted">Nenhum pagamento ainda.</td></tr> }
                    </table>
                  </div>
                }
                @case ('meses') {
                  @for (r of months(); track r.m) {
                    <div class="card">
                      <h3>{{ label(r.m) }}
                        @if (r.closed) { <span class="badge pos">🔒 Fechado</span> } @else { <span class="badge">Em andamento</span> }</h3>
                      <div class="kpis">
                        <div class="kpi"><span class="l">Rotina</span><span class="v">{{ r.s.pct }}%</span></div>
                        <div class="kpi"><span class="l">Ganhos + bônus</span><span class="v pos">{{ r.s.E + r.s.B | brl }}</span></div>
                        <div class="kpi"><span class="l">Perdi</span><span class="v neg">{{ r.s.X | brl }}</span></div>
                        <div class="kpi hl"><span class="l">Saldo</span><span class="v">{{ r.s.net | brl }}</span></div>
                      </div>
                      @if (r.lost.length) {
                        <p class="muted sm" style="margin:8px 0 0">O que me custou:
                          @for (a of r.lost; track a.id) { <span class="neg">{{ a.n }} {{ a.count }}× (−{{ a.count * a.v | brl }})</span>{{ $last ? '' : ' · ' }} }</p>
                      }
                      @if (r.s.net > 0) {
                        <p class="sm" style="margin:8px 0 0">
                          {{ r.closed ? 'Investir' : 'Investir (previsão)' }}: <b>{{ r.split.invest | brl }}</b>{{ r.invest ? ' ✓ guardado' : '' }} ·
                          {{ r.closed ? 'Dízimo' : 'Dízimo (previsão)' }}: <b>{{ r.split.tithe | brl }}</b>{{ r.tithe ? ' ✓ entregue' : '' }}
                        </p>
                      }
                    </div>
                  } @empty { <p class="muted">Ainda não há meses para mostrar.</p> }
                }
              }
            } @else { <p class="muted center-t">Carregando…</p> }
          }
        }
      </div>
    }
  `,
})
export class ChildAppComponent {
  protected readonly auth = inject(AuthService);
  protected readonly viewer = inject(ViewerService);
  protected readonly code = signal(new URLSearchParams(location.search).get('c') ?? '');
  protected readonly pin = signal('');
  protected readonly busy = signal(false);
  protected readonly busyId = signal('');
  protected readonly error = signal('');
  protected readonly tab = signal<Tab>('hoje');
  protected readonly tabs: { id: Tab; n: string }[] = [
    { id: 'hoje', n: 'Hoje' }, { id: 'semana', n: 'Semana' }, { id: 'resumo', n: 'Meu dinheiro' }, { id: 'meses', n: 'Meses' },
  ];
  protected readonly today = ymd(new Date());
  protected readonly dn = DN;
  protected readonly ds = DS;
  protected readonly wd = weekday;
  protected readonly fmt = fmtD;
  protected readonly label = monthLabel;
  protected readonly investPct = INVEST_PCT;
  protected readonly tithePct = TITHE_PCT;
  protected readonly grad = (c: string) => `linear-gradient(135deg, ${c}, color-mix(in srgb, ${c} 55%, #1e1b4b))`;
  protected readonly val = (e: Event) => (e.target as HTMLInputElement).value;

  private readonly s = computed(() => this.viewer.state());
  protected readonly vac = computed(() => { const k = this.viewer.kid(); return !!k && (k.vac ?? []).some((p) => p.f <= this.today && (!p.t || this.today < p.t)); });
  protected readonly items = computed(() => { const k = this.viewer.kid(); return k ? itemsOfDay(k, this.today) : []; });
  protected readonly log = computed(() => { const k = this.viewer.kid(); return k ? getLog(this.s(), k.id, this.today) : { r: {}, a: {} }; });
  protected readonly done = computed(() => this.items().filter((i) => this.log().r[i.id]).length);
  protected readonly pct = computed(() => (this.items().length ? Math.round((this.done() / this.items().length) * 100) : 0));
  protected readonly totals = computed(() => amounts(this.log(), this.s().acts));
  protected readonly closedToday = computed(() => this.viewer.isClosed(this.today));
  protected readonly streakText = computed(() => { const k = this.viewer.kid(); if (!k) return '0 dias seguidos'; const i = streakInfo(this.s(), k, this.today); return `${streakLabel(i)} ${i.n === 1 && !i.capped ? 'dia seguido' : 'dias seguidos'}`; });

  protected readonly week = computed(() => {
    const k = this.viewer.kid();
    if (!k) return [];
    const monday = shiftDay(this.today, -((weekday(this.today) + 6) % 7));
    return Array.from({ length: 7 }, (_, n) => {
      const d = shiftDay(monday, n);
      return { d, items: itemsOfDay(k, d), log: getLog(this.s(), k.id, d) };
    });
  });

  protected readonly led = computed(() => { const k = this.viewer.kid(); return k ? ledger(this.s(), k.id) : { closedNet: 0, paid: 0, due: 0, invest: 0, tithe: 0, free: 0 }; });
  protected readonly mont = computed(() => { const k = this.viewer.kid(); return montante(k ? monthSeps(this.s(), k.id) : []); });
  protected readonly payments = computed(() => this.s().payments);
  protected readonly curSplit = computed(() => {
    const k = this.viewer.kid();
    return splitNet(k ? resolveMonth(this.s(), k, this.today.slice(0, 7), this.today).m.net : 0);
  });

  /** Todos os meses com algum registro, do mais recente para o mais antigo. */
  protected readonly months = computed(() => {
    const k = this.viewer.kid(), s = this.s();
    if (!k) return [];
    const set = new Set<string>([this.today.slice(0, 7)]);
    for (const key of Object.keys(s.log)) set.add(key.split('|')[1].slice(0, 7));
    for (const c of Object.values(s.closings)) set.add(c.month);
    return [...set].sort().reverse().map((m) => {
      const { m: sum, closed } = resolveMonth(s, k, m, this.today);
      const byAct = closed ? closed.byAct : actCounts(s.acts, sum);
      return {
        m, s: sum, closed: !!closed, split: splitNet(sum.net), lost: byAct.filter((a) => a.t === 'x'),
        invest: s.separations.some((x) => x.id === separationId(k.id, m, 'invest')),
        tithe: s.separations.some((x) => x.id === separationId(k.id, m, 'tithe')),
      };
    });
  });

  protected async submit() {
    this.error.set(''); this.busy.set(true);
    try { await this.auth.loginChild(this.code(), this.pin()); this.pin.set(''); }
    catch (e) { this.error.set(childAuthMessage(e)); }
    finally { this.busy.set(false); }
  }

  protected async toggle(itemId: string) {
    this.error.set(''); this.busyId.set(itemId);
    try { await this.viewer.toggleTask(this.today, itemId); }
    catch { this.error.set('Não consegui salvar agora. Tente de novo.'); }
    finally { this.busyId.set(''); }
  }
}
