import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { inputChecked, inputValue } from '../core/date-utils';
import { StoreService } from '../core/store.service';

@Component({
  template: `
    <div class="page-h"><div><h1>Adicionar filho(a)</h1><div class="sub">Cada filho ganha um painel próprio</div></div></div>
    <div class="card" style="max-width:560px">
      <div class="row"><input type="text" placeholder="Nome" (input)="name.set(val($event))"></div>
      <label><input type="checkbox" checked (change)="tpl.set(chk($event))"> Começar com a rotina-modelo (acordar, escola, jantar, dormir…)</label>
      <div class="row"><button class="btn primary" (click)="add()">Adicionar</button></div>
    </div>
  `,
})
export class NewKidComponent {
  private readonly store = inject(StoreService);
  private readonly router = inject(Router);
  protected readonly name = signal('');
  protected readonly tpl = signal(true);
  protected readonly val = inputValue;
  protected readonly chk = inputChecked;

  protected add() {
    const n = this.name().trim();
    if (!n) return;
    this.router.navigate(['/filho', this.store.addKid(n, this.tpl())]);
  }
}
