import { Component, computed, inject } from '@angular/core';
import { centsToInput, inputValue, parseCents } from '../core/date-utils';
import { StoreService } from '../core/store.service';
import { IconComponent } from '../ui/icon';

@Component({
  imports: [IconComponent],
  template: `
    <div class="page-h"><div><h1>Atividades</h1><div class="sub">Valem para todos os filhos</div></div></div>
    <div class="grid2">
    @for (g of groups(); track g.t) {
      <div class="card">
        <h3 [class]="g.t === 'p' ? 'pos' : 'neg'">{{ g.title }}</h3>
        @for (a of g.list; track a.id) {
          <div class="ri">
            <input type="text" [value]="a.n" (change)="store.patchActivity(a.id, { n: val($event) })">
            <input type="text" inputmode="decimal" size="5" [value]="fmt(a.v)" (change)="store.patchActivity(a.id, { v: num(val($event)) })">
            <button class="x" title="Apagar" aria-label="Apagar atividade" (click)="store.removeActivity(a.id)"><app-icon name="x" /></button>
          </div>
        }
        <div class="row"><button class="btn" (click)="store.addActivity(g.t)"><app-icon name="plus" [size]="14" /> {{ g.add }}</button></div>
      </div>
    }
    </div>
    <div class="card" style="margin-top:16px">
      <h3>Bônus por dia 100% da rotina (R$)</h3>
      <div class="row"><input type="text" inputmode="decimal" size="6" [value]="fmt(store.state().bonus)" (change)="store.setBonus(num(val($event)))"></div>
      <p class="mut">Vale para todos os filhos. Deixe 0 para não usar.</p>
    </div>
  `,
})
export class ActivitiesComponent {
  protected readonly store = inject(StoreService);
  protected readonly val = inputValue;
  protected readonly num = parseCents;
  protected readonly fmt = centsToInput;
  protected readonly groups = computed(() => {
    const acts = this.store.state().acts;
    return [
      { t: 'p' as const, title: 'Práticas remuneradas (R$)', add: 'Remunerada', list: acts.filter((a) => a.t === 'p') },
      { t: 'x' as const, title: 'Práticas puníveis (desconto em R$)', add: 'Punível', list: acts.filter((a) => a.t === 'x') },
    ];
  });
}
