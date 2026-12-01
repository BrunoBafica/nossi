import { Component, inject } from '@angular/core';
import { monthLabel } from '../core/date-utils';
import { ViewState } from '../core/view-state';
import { IconComponent } from './icon';

@Component({
  selector: 'app-month-nav',
  imports: [IconComponent],
  template: `
    <div class="mnav">
      <button type="button" aria-label="Mês anterior" (click)="view.shift(-1)"><app-icon name="left" /></button>
      <span>{{ label() }}</span>
      <button type="button" aria-label="Próximo mês" (click)="view.shift(1)"><app-icon name="right" /></button>
    </div>
    <button type="button" class="btn sm" (click)="view.current()">Mês atual</button>
  `,
  host: { style: 'display:inline-flex;gap:8px;align-items:center' },
})
export class MonthNavComponent {
  protected readonly view = inject(ViewState);
  protected readonly label = () => monthLabel(this.view.month());
}
