import { Component, computed, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { DS, WEEK_ORDER } from '../core/constants';
import { inVacation } from '../core/calc';
import { inputValue, ymd } from '../core/date-utils';
import { RoutineSet, StoreService } from '../core/store.service';
import { IconComponent } from '../ui/icon';
import { PrintRoutineComponent } from '../ui/print-routine';
import { KidAccessComponent } from './kid-access';

@Component({
  imports: [IconComponent, PrintRoutineComponent, KidAccessComponent],
  template: `
    @if (kid(); as k) {
      <div class="card"><b>Nome</b>
        <div class="row"><input type="text" [value]="k.n" (change)="store.renameKid(k.id, val($event))"></div>
      </div>
      <div class="card">
        <b>Modo férias</b>
        <p class="mut">
          @if (vacation()) { <b>Modo férias ligado.</b> A aba “Hoje” e os relatórios usam a rotina de férias de {{ k.n }}. }
          @else { Rotina escolar em uso. Ao ligar o modo férias, {{ k.n }} passa a usar outra rotina; a primeira vez começa como cópia da escolar. }
        </p>
        <div class="row">
          <button class="btn" [class.primary]="!vacation()" (click)="toggleVacation(k.id)">
            {{ vacation() ? 'Voltar para a rotina escolar' : 'Ligar modo férias' }}
          </button>
        </div>
      </div>
      <div class="card">
        <div class="row" role="tablist" aria-label="Rotina em edição">
          <button class="btn" [class.primary]="editing() === 'r'" role="tab" [attr.aria-selected]="editing() === 'r'" (click)="editing.set('r')">Escola</button>
          <button class="btn" [class.primary]="editing() === 'rv'" role="tab" [attr.aria-selected]="editing() === 'rv'" (click)="editing.set('rv')">Férias</button>
        </div>
        <b>Rotina {{ editing() === 'rv' ? 'de férias' : 'escolar' }} de {{ k.n }}</b>
        <p class="mut">Escolha os dias de cada tarefa. Ela aparece na aba “Hoje” nesses dias, quando esta rotina está em uso.</p>
        @if (editing() === 'rv' && !k.rv) {
          <p class="mut">{{ k.n }} ainda não tem rotina de férias.</p>
          <div class="row"><button class="btn primary" (click)="store.createVacationRoutine(k.id)">Criar a partir da rotina escolar</button></div>
        } @else {
          @for (i of sorted(); track i.id) {
            <div class="ri">
              <input type="time" [value]="i.h" (blur)="commitTime(k.id, i.id, i.h, val($event))" (keydown.enter)="$any($event.target).blur()">
              <input type="text" [value]="i.n" (change)="store.patchRoutineItem(k.id, i.id, { n: val($event) }, editing())">
              <span>
                @for (n of week; track n) {
                  <button class="dc" [class.on]="i.d.includes(n)" (click)="store.toggleRoutineDay(k.id, i.id, n, editing())">{{ ds[n] }}</button>
                }
              </span>
              <button class="x" title="Apagar" aria-label="Apagar tarefa" (click)="store.removeRoutineItem(k.id, i.id, editing())"><app-icon name="x" /></button>
            </div>
          }
          <div class="row"><button class="btn primary" (click)="store.addRoutineItem(k.id, editing())"><app-icon name="plus" /> Tarefa</button></div>
        }
      </div>
      <div class="card">
        <b>Imprimir rotina</b>
        <p class="mut">Gera uma folha com a rotina {{ editing() === 'rv' ? 'de férias' : 'escolar' }} de {{ k.n }} para imprimir ou salvar em PDF. Cada tarefa vem com um quadradinho para marcar.</p>
        <label class="chk"><input type="checkbox" [checked]="withActs()" (change)="withActs.set($any($event.target).checked)"> Incluir práticas remuneradas e puníveis</label>
        <div class="row"><button class="btn primary" (click)="print()">Imprimir ou salvar PDF</button></div>
      </div>
      <app-kid-access [kid]="k" />
      <app-print-routine [kid]="k" [routine]="list()" [label]="editing() === 'rv' ? 'Férias' : ''" [acts]="withActs() ? store.state().acts : []" />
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
  /** Qual rotina está sendo editada/impressa. */
  protected readonly editing = signal<RoutineSet>('r');
  protected readonly vacation = computed(() => { const k = this.kid(); return !!k && inVacation(k, ymd(new Date())); });
  protected readonly val = inputValue;
  protected readonly ds = DS;
  protected readonly week = WEEK_ORDER;
  protected readonly kid = computed(() => this.store.state().kids.find((k) => k.id === this.id()));
  protected readonly list = computed(() => { const k = this.kid(); return !k ? [] : this.editing() === 'rv' ? (k.rv ?? []) : k.r; });
  protected readonly sorted = computed(() => [...this.list()].sort((a, b) => a.h.localeCompare(b.h)));

  protected toggleVacation(kidId: string) {
    const on = !this.vacation();
    this.store.setVacation(kidId, on);
    this.editing.set(on ? 'rv' : 'r');
  }

  /** Só grava (e reordena a lista) quando o campo perde o foco, para dar tempo de terminar de digitar. */
  protected commitTime(kidId: string, itemId: string, current: string, typed: string) {
    const h = typed || current;
    if (h !== current) this.store.patchRoutineItem(kidId, itemId, { h }, this.editing());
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
