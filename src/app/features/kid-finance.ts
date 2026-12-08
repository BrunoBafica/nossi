import { Component, computed, inject, input, signal } from '@angular/core';
import { BrlPipe } from '../core/brl.pipe';
import { INVEST_PCT, TITHE_PCT, ledger, splitNet } from '../core/calc';
import { fmtD, inputValue, monthLabel, parseCents, ymd } from '../core/date-utils';
import { FamilyService } from '../core/family.service';
import { StoreService } from '../core/store.service';
import { IconComponent } from '../ui/icon';

@Component({
  imports: [BrlPipe, IconComponent],
  template: `
    @if (kid(); as k) {
      <div class="kpis">
        <div class="kpi"><span class="l">Saldo dos meses fechados</span><span class="v pos">{{ led().closedNet | brl }}</span><span class="d">soma dos fechamentos</span></div>
        <div class="kpi"><span class="l">Já pago</span><span class="v">{{ led().paid | brl }}</span></div>
        <div class="kpi hl"><span class="l">A pagar</span><span class="v">{{ led().due | brl }}</span><span class="d">fechados − pagos</span></div>
      </div>
      <div class="kpis">
        <div class="kpi"><span class="l">Investimento acumulado</span><span class="v pos">{{ led().invest | brl }}</span><span class="d">{{ investPct }}% de cada mês fechado</span></div>
        <div class="kpi"><span class="l">Dízimo acumulado</span><span class="v pos">{{ led().tithe | brl }}</span><span class="d">{{ tithePct }}% de cada mês fechado</span></div>
        <div class="kpi"><span class="l">Livre para gastar</span><span class="v">{{ led().free | brl }}</span><span class="d">o restante dos meses fechados</span></div>
      </div>
      <div class="grid2">
        <div class="card sc">
          <h3>Meses fechados</h3>
          <table>
            <tr><th>Mês</th><th>Rotina</th><th>Saldo</th><th>Investir</th><th>Dízimo</th><th>Livre</th></tr>
            @for (c of closed(); track c.month) {
              <tr><td style="text-transform:capitalize">{{ label(c.month) }}</td><td>{{ c.summary.pct }}%</td><td><b>{{ c.summary.net | brl }}</b></td>
                <td>{{ part(c.summary.net).invest | brl }}</td><td>{{ part(c.summary.net).tithe | brl }}</td><td>{{ part(c.summary.net).free | brl }}</td></tr>
            } @empty { <tr><td colspan="6" class="muted">Nenhum mês fechado ainda. Feche o mês na aba Relatório.</td></tr> }
          </table>
        </div>
        <div class="card">
          <h3>Registrar pagamento</h3>
          <div class="row" style="margin-top:0">
            <input type="text" inputmode="decimal" placeholder="Valor (R$)" [value]="amount()" (input)="amount.set(val($event))">
            <input type="date" [value]="date()" (change)="date.set(val($event) || date())">
          </div>
          <div class="row"><input type="text" placeholder="Observação (opcional)" maxlength="200" [value]="note()" (input)="note.set(val($event))"></div>
          @if (error()) { <p class="neg sm">{{ error() }}</p> }
          <button class="btn primary" (click)="add(k.id)"><app-icon name="plus" [size]="14" /> Registrar</button>
          <p class="muted sm">Os pagamentos são um registro de controle: o sistema não movimenta dinheiro.</p>
        </div>
      </div>
      <div class="card sc">
        <h3>Pagamentos</h3>
        <table>
          <tr><th>Data</th><th>Observação</th><th>Valor</th>@if (family.isOwner()) { <th></th> }</tr>
          @for (p of pays(); track p.id) {
            <tr><td>{{ fmt(p.date) }}/{{ p.date.slice(0, 4) }}</td><td style="text-align:left">{{ p.note || '—' }}</td><td><b>{{ p.amount | brl }}</b></td>
              @if (family.isOwner()) { <td><button class="x" aria-label="Apagar pagamento" (click)="remove(p.id)"><app-icon name="x" /></button></td> }</tr>
          } @empty { <tr><td colspan="4" class="muted">Nenhum pagamento registrado.</td></tr> }
        </table>
      </div>
    }
  `,
})
export class KidFinanceComponent {
  private readonly store = inject(StoreService);
  protected readonly family = inject(FamilyService);
  readonly id = input.required<string>();
  protected readonly amount = signal('');
  protected readonly date = signal(ymd(new Date()));
  protected readonly note = signal('');
  protected readonly error = signal('');
  protected readonly val = inputValue;
  protected readonly fmt = fmtD;
  protected readonly label = monthLabel;
  protected readonly part = splitNet;
  protected readonly investPct = INVEST_PCT;
  protected readonly tithePct = TITHE_PCT;

  protected readonly kid = computed(() => this.store.state().kids.find((k) => k.id === this.id()));
  protected readonly led = computed(() => ledger(this.store.state(), this.id()));
  protected readonly closed = computed(() =>
    Object.values(this.store.state().closings).filter((c) => c.kidId === this.id()).sort((a, b) => b.month.localeCompare(a.month)));
  protected readonly pays = computed(() => this.store.state().payments.filter((p) => p.kidId === this.id()));

  protected add(kidId: string) {
    const cents = parseCents(this.amount());
    if (cents <= 0) { this.error.set('Informe um valor maior que zero.'); return; }
    if (cents > 100000000) { this.error.set('Valor alto demais.'); return; }
    this.error.set('');
    this.store.addPayment(kidId, cents, this.date(), this.note());
    this.amount.set(''); this.note.set('');
  }
  protected remove(id: string) { if (confirm('Apagar este pagamento?')) this.store.removePayment(id); }
}
