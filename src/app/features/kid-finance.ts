import { Component, computed, inject, input, signal } from '@angular/core';
import { BrlPipe } from '../core/brl.pipe';
import { INVEST_PCT, TITHE_PCT, closedYears, ledger, monthSeps, montante } from '../core/calc';
import { SeparationKind } from '../core/models';
import { fmtD, inputValue, monthLabel, parseCents, ymd } from '../core/date-utils';
import { FamilyService } from '../core/family.service';
import { StoreService } from '../core/store.service';
import { IconComponent } from '../ui/icon';

@Component({
  imports: [BrlPipe, IconComponent],
  template: `
    @if (kid(); as k) {
      <div class="page-h">
        <h2>Montante de {{ k.n }}</h2>
        <select class="yearsel" aria-label="Período" [value]="year()" (change)="year.set(val($event))">
          <option value="">Todo o período</option>
          @for (y of years(); track y) { <option [value]="y" [selected]="y === year()">{{ y }}</option> }
        </select>
      </div>
      <div class="kpis">
        <div class="kpi"><span class="l">Ganhou</span><span class="v pos">{{ mont().earned | brl }}</span><span class="d">{{ mont().months }} {{ mont().months === 1 ? 'mês fechado' : 'meses fechados' }}</span></div>
        <div class="kpi"><span class="l">Guardado</span><span class="v pos">{{ mont().saved | brl }}</span><span class="d">falta guardar {{ mont().toSave | brl }}</span></div>
        <div class="kpi"><span class="l">Dizimado</span><span class="v pos">{{ mont().tithed | brl }}</span><span class="d">falta dizimar {{ mont().toTithe | brl }}</span></div>
        <div class="kpi"><span class="l">Livre para gastar</span><span class="v">{{ mont().free | brl }}</span><span class="d">{{ investPct }}% investir · {{ tithePct }}% dízimo</span></div>
      </div>
      <div class="kpis">
        <div class="kpi"><span class="l">Saldo dos meses fechados</span><span class="v pos">{{ led().closedNet | brl }}</span><span class="d">todo o período</span></div>
        <div class="kpi"><span class="l">Já pago</span><span class="v">{{ led().paid | brl }}</span></div>
        <div class="kpi hl"><span class="l">A pagar</span><span class="v">{{ led().due | brl }}</span><span class="d">fechados − pagos</span></div>
      </div>
      <div class="card sc">
          <h3>Meses fechados</h3>
          <table>
            <tr><th>Mês</th><th>Saldo</th><th>Investir ({{ investPct }}%)</th><th>Dízimo ({{ tithePct }}%)</th></tr>
            @for (r of rows(); track r.month) {
              <tr>
                <td style="text-transform:capitalize">{{ label(r.month) }}</td>
                <td><b>{{ r.net | brl }}</b></td>
                <td>{{ r.split.invest | brl }}
                  @if (r.split.invest > 0) {
                    @if (r.invest; as x) { <button class="btn sm" title="Desfazer" (click)="undo(x.id)">✓ Guardado {{ fmt(x.date) }}</button> }
                    @else { <button class="btn sm primary" (click)="mark(k.id, r.month, 'invest', r.split.invest)">Marcar guardado</button> }
                  }
                </td>
                <td>{{ r.split.tithe | brl }}
                  @if (r.split.tithe > 0) {
                    @if (r.tithe; as x) { <button class="btn sm" title="Desfazer" (click)="undo(x.id)">✓ Dizimado {{ fmt(x.date) }}</button> }
                    @else { <button class="btn sm primary" (click)="mark(k.id, r.month, 'tithe', r.split.tithe)">Marcar dizimado</button> }
                  }
                </td>
              </tr>
            } @empty { <tr><td colspan="4" class="muted">Nenhum mês fechado ainda. Feche o mês na aba Relatório.</td></tr> }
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
  protected readonly year = signal(ymd(new Date()).slice(0, 4));
  protected readonly investPct = INVEST_PCT;
  protected readonly tithePct = TITHE_PCT;

  protected readonly kid = computed(() => this.store.state().kids.find((k) => k.id === this.id()));
  protected readonly led = computed(() => ledger(this.store.state(), this.id()));
  protected readonly years = computed(() => closedYears(this.store.state(), this.id()));
  protected readonly rows = computed(() => monthSeps(this.store.state(), this.id(), this.year()));
  protected readonly mont = computed(() => montante(this.rows()));
  protected readonly pays = computed(() => this.store.state().payments.filter((p) => p.kidId === this.id()));

  protected add(kidId: string) {
    const cents = parseCents(this.amount());
    if (cents <= 0) { this.error.set('Informe um valor maior que zero.'); return; }
    if (cents > 100000000) { this.error.set('Valor alto demais.'); return; }
    this.error.set('');
    this.store.addPayment(kidId, cents, this.date(), this.note());
    this.amount.set(''); this.note.set('');
  }
  protected mark(kidId: string, month: string, kind: SeparationKind, amount: number) { this.store.markSeparated(kidId, month, kind, amount); }
  protected undo(id: string) { if (confirm('Desfazer esta marcação?')) this.store.unmarkSeparated(id); }
  protected remove(id: string) { if (confirm('Apagar este pagamento?')) this.store.removePayment(id); }
}
