import { Injectable, signal } from '@angular/core';
import { shiftMonth, ymd } from './date-utils';

/** Estado de visualização compartilhado entre telas (mês selecionado). */
@Injectable({ providedIn: 'root' })
export class ViewState {
  readonly month = signal(ymd(new Date()).slice(0, 7));
  shift(n: number) { this.month.set(shiftMonth(this.month(), n)); }
  current() { this.month.set(ymd(new Date()).slice(0, 7)); }
}
