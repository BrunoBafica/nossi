import { Component, computed, input } from '@angular/core';
import { BrlPipe } from '../core/brl.pipe';
import { DS, WEEK_ORDER } from '../core/constants';
import { Activity, Kid, RoutineItem } from '../core/models';
import { LogoComponent } from './logo';

/**
 * Folha da rotina semanal para imprimir ou salvar em PDF. Fica escondida na tela
 * e só aparece na impressão (veja `.print-sheet` em styles.css).
 */
@Component({
  selector: 'app-print-routine',
  imports: [BrlPipe, LogoComponent],
  template: `
    <section class="print-sheet" [style.--kc]="kid().c">
      <header class="ps-head">
        <div>
          <h1>Rotina semanal de {{ kid().n }}@if (label()) { — {{ label() }} }</h1>
          <p>Semana de ____ / ____ / ________ a ____ / ____ / ________</p>
        </div>
        <app-logo [size]="34" />
      </header>

      <table class="ps-grid">
        <thead>
          <tr>
            <th class="ps-h">Horário</th>
            <th class="ps-t">Tarefa</th>
            @for (n of week; track n) { <th>{{ ds[n] }}</th> }
          </tr>
        </thead>
        <tbody>
          @for (i of items(); track i.id) {
            <tr>
              <td class="ps-h">{{ i.h }}</td>
              <td class="ps-t">{{ i.n }}</td>
              @for (n of week; track n) {
                <td [class.off]="!i.d.includes(n)">@if (i.d.includes(n)) { <span class="box"></span> }</td>
              }
            </tr>
          } @empty {
            <tr><td colspan="9" class="ps-empty">Nenhuma tarefa cadastrada na rotina.</td></tr>
          }
        </tbody>
      </table>

      @if (acts().length) {
        <div class="ps-acts">
          <div>
            <h2>Práticas remuneradas</h2>
            @for (a of paid(); track a.id) { <p><span class="box"></span> {{ a.n }} <b>+{{ a.v | brl }}</b></p> }
          </div>
          <div>
            <h2>Práticas puníveis</h2>
            @for (a of punish(); track a.id) { <p><span class="box"></span> {{ a.n }} <b>−{{ a.v | brl }}</b></p> }
          </div>
        </div>
      }
      <footer class="ps-foot">Marque cada tarefa cumprida. No fim do mês: 20% para investir e 10% de dízimo.</footer>
    </section>
  `,
})
export class PrintRoutineComponent {
  readonly kid = input.required<Kid>();
  /** Tarefas da folha (escolar ou férias). */
  readonly routine = input.required<RoutineItem[]>();
  readonly label = input('');
  /** Atividades a listar no rodapé (vazio para ocultar). */
  readonly acts = input<Activity[]>([]);
  protected readonly ds = DS;
  protected readonly week = WEEK_ORDER;
  protected readonly items = computed(() => [...this.routine()].sort((a, b) => a.h.localeCompare(b.h)));
  protected readonly paid = computed(() => this.acts().filter((a) => a.t === 'p'));
  protected readonly punish = computed(() => this.acts().filter((a) => a.t === 'x'));
}
