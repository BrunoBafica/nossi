import { Component, computed, inject, input, signal } from '@angular/core';
import { BrlPipe } from '../core/brl.pipe';
import { amounts, getLog, itemsOfDay } from '../core/calc';
import { DN } from '../core/constants';
import { fmtD, inputChecked, inputValue, shiftDay, weekday, ymd } from '../core/date-utils';
import { StoreService } from '../core/store.service';
import { IconComponent } from '../ui/icon';

@Component({
  imports: [BrlPipe, IconComponent],
  template: `
    @if (kid(); as k) {
      <div class="row" style="margin-top:0">
        <button class="btn" aria-label="Dia anterior" (click)="date.set(shift(date(), -1))"><app-icon name="left" /></button>
        <input type="date" [value]="date()" (change)="date.set(val($event) || date())">
        <button class="btn" aria-label="Próximo dia" (click)="date.set(shift(date(), 1))"><app-icon name="right" /></button>
        <button class="btn" (click)="date.set(today())">Hoje</button>
      </div>
      @if (closed()) { <div class="note">🔒 <span>Este mês está <b>fechado</b>: os registros não podem ser alterados. Reabra o mês no Relatório para editar.</span></div> }
      <div class="grid2">
        <div class="card">
          <h3>{{ dayName() }}, {{ fmt(date()) }} · {{ done() }}/{{ items().length }} ({{ pct() }}%)</h3>
          <div class="bar" style="margin-bottom:8px"><span [style.width.%]="pct()" [style.background]="k.c"></span></div>
          @for (x of items(); track x.id) {
            <label class="chk" [class.done]="log().r[x.id]">
              <input type="checkbox" [disabled]="closed()" [checked]="!!log().r[x.id]" (change)="store.setRoutineDone(k.id, date(), x.id, chk($event))">
              <span class="t">{{ x.h }}</span><span class="tx">{{ x.n }}</span>
            </label>
          } @empty {
            <p class="muted">Sem rotina neste dia. Ajuste na aba “Rotina semanal”.</p>
          }
        </div>
        <div>
          @for (g of groups(); track g.t) {
            <div class="card">
              <h3 [class]="g.t === 'p' ? 'pos' : 'neg'">{{ g.title }}</h3>
              @for (a of g.list; track a.id) {
                <div class="act">
                  <span class="n">{{ a.n }} <span [class]="g.t === 'p' ? 'pos sm' : 'neg sm'">{{ g.t === 'p' ? '+' : '−' }}{{ a.v | brl }}</span></span>
                  <span class="ctl">
                    <button aria-label="Diminuir" [disabled]="closed()" (click)="store.incActivity(k.id, date(), a.id, -1)">−</button>
                    <b>{{ log().a[a.id] || 0 }}</b>
                    <button aria-label="Aumentar" [disabled]="closed()" (click)="store.incActivity(k.id, date(), a.id, 1)">+</button>
                  </span>
                </div>
              }
            </div>
          }
          <div class="card">
            <h3>Resumo do dia</h3>
            <div class="stats" style="border:0;margin:0;padding:0">
              <div>Ganhos<b class="pos">{{ totals()[0] | brl }}</b></div>
              <div>Descontos<b class="neg">{{ totals()[1] | brl }}</b></div>
              <div>Saldo<b>{{ totals()[0] - totals()[1] | brl }}</b></div>
            </div>
          </div>
        </div>
      </div>
    }
  `,
})
export class KidTodayComponent {
  protected readonly store = inject(StoreService);
  readonly id = input.required<string>();
  protected readonly date = signal(ymd(new Date()));
  protected readonly today = () => ymd(new Date());
  protected readonly shift = shiftDay;
  protected readonly val = inputValue;
  protected readonly chk = inputChecked;
  protected readonly fmt = fmtD;

  protected readonly closed = computed(() => this.store.isClosed(this.id(), this.date()));
  protected readonly kid = computed(() => this.store.state().kids.find((k) => k.id === this.id()));
  protected readonly dayName = computed(() => DN[weekday(this.date())]);
  protected readonly items = computed(() => { const k = this.kid(); return k ? itemsOfDay(k, this.date()) : []; });
  protected readonly log = computed(() => getLog(this.store.state(), this.id(), this.date()));
  protected readonly done = computed(() => this.items().filter((x) => this.log().r[x.id]).length);
  protected readonly pct = computed(() => (this.items().length ? Math.round((this.done() / this.items().length) * 100) : 0));
  protected readonly totals = computed(() => amounts(this.log(), this.store.state().acts));
  protected readonly groups = computed(() => {
    const acts = this.store.state().acts;
    return [
      { t: 'p' as const, title: 'Práticas remuneradas', list: acts.filter((a) => a.t === 'p') },
      { t: 'x' as const, title: 'Práticas puníveis', list: acts.filter((a) => a.t === 'x') },
    ];
  });
}
