import { Component, computed, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { DS, WEEK_ORDER } from '../core/constants';
import { inputValue } from '../core/date-utils';
import { StoreService } from '../core/store.service';
import { IconComponent } from '../ui/icon';

@Component({
  imports: [IconComponent],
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

  protected remove(id: string) {
    if (!this.confirming()) { this.confirming.set(true); return; }
    this.store.deleteKid(id);
    this.router.navigate(['/']);
  }
}
