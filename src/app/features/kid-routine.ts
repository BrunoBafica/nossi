import { Component, computed, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { DS, WEEK_ORDER } from '../core/constants';
import { inputValue } from '../core/date-utils';
import { StoreService } from '../core/store.service';
import { IconComponent } from '../ui/icon';
import { PrintRoutineComponent } from '../ui/print-routine';

@Component({
  imports: [IconComponent, PrintRoutineComponent],
  template: `
    @if (kid(); as k) {
      <div class="card"><b>Nome</b>
        <div class="row"><input type="text" [value]="k.n" (change)="store.renameKid(k.id, val($event))"></div>
      </div>
      <div class="card">
        <b>Rotina semanal de {{ k.n }}</b>
        <p class="mut">Escolha os dias de cada tarefa. Ela aparece na aba “Hoje” nesses dias.</p>
        @for (i of sorted(); track i.id) {
          <div class="ri">
            <input type="time" [value]="i.h" (blur)="commitTime(k.id, i.id, i.h, val($event))" (keydown.enter)="$any($event.target).blur()">
            <input type="text" [value]="i.n" (change)="store.patchRoutineItem(k.id, i.id, { n: val($event) })">
            <span>
              @for (n of week; track n) {
                <button class="dc" [class.on]="i.d.includes(n)" (click)="store.toggleRoutineDay(k.id, i.id, n)">{{ ds[n] }}</button>
              }
            </span>
            <button class="x" title="Apagar" aria-label="Apagar tarefa" (click)="store.removeRoutineItem(k.id, i.id)"><app-icon name="x" /></button>
          </div>
        }
        <div class="row"><button class="btn primary" (click)="store.addRoutineItem(k.id)"><app-icon name="plus" /> Tarefa</button></div>
      </div>
      <div class="card">
        <b>Imprimir rotina</b>
        <p class="mut">Gera uma folha com a semana de {{ k.n }} para imprimir ou salvar em PDF. Cada tarefa vem com um quadradinho para marcar.</p>
        <label class="chk"><input type="checkbox" [checked]="withActs()" (change)="withActs.set($any($event.target).checked)"> Incluir práticas remuneradas e puníveis</label>
        <div class="row"><button class="btn primary" (click)="print()">Imprimir ou salvar PDF</button></div>
      </div>
      <app-print-routine [kid]="k" [acts]="withActs() ? store.state().acts : []" />
      <div class="row">
        <button class="btn dang" (click)="remove(k.id)">{{ confirming() ? 'Toque de novo para apagar' : 'Apagar ' + k.n }}</button>
      </div>
    }
  `,
})
export class KidRoutineComponent {
  protected readonly store = inject(StoreService);
  private readonly router = inject(Router);
  readonly id = input.required<string>();
  protected readonly confirming = signal(false);
  protected readonly withActs = signal(true);
  protected readonly val = inputValue;
  protected readonly ds = DS;
  protected readonly week = WEEK_ORDER;
  protected readonly kid = computed(() => this.store.state().kids.find((k) => k.id === this.id()));
  protected readonly sorted = computed(() => [...(this.kid()?.r ?? [])].sort((a, b) => a.h.localeCompare(b.h)));

  /** Só grava (e reordena a lista) quando o campo perde o foco, para dar tempo de terminar de digitar. */
  protected commitTime(kidId: string, itemId: string, current: string, typed: string) {
    const h = typed || current;
    if (h !== current) this.store.patchRoutineItem(kidId, itemId, { h });
  }

  /** Marca a página como "em impressão" para esconder o resto e imprime só a folha. */
  protected print() {
    const root = document.documentElement;
    root.classList.add('printing');
    window.addEventListener('afterprint', () => root.classList.remove('printing'), { once: true });
    window.print();
  }

  protected remove(id: string) {
    if (!this.confirming()) { this.confirming.set(true); return; }
    this.store.deleteKid(id);
    this.router.navigate(['/']);
  }
}
