import { Component, computed, inject, input } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { getLog, inVacation, itemsOfDay, streakInfo, streakLabel } from '../core/calc';
import { DN } from '../core/constants';
import { weekday, ymd } from '../core/date-utils';
import { StoreService } from '../core/store.service';

@Component({
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  template: `
    @if (kid(); as k) {
      <section class="kid-banner" [style.background]="grad(k.c)">
        <span class="av lg glass">{{ k.n.charAt(0).toUpperCase() }}</span>
        <div><h1>{{ k.n }}</h1><div class="sub">{{ subtitle() }}</div></div>
      </section>
      <nav class="tabs" aria-label="Seções do filho">
        <a class="tab" routerLink="painel" routerLinkActive="on">Painel</a>
        <a class="tab" routerLink="hoje" routerLinkActive="on">Hoje</a>
        <a class="tab" routerLink="rotina" routerLinkActive="on">Rotina semanal</a>
        <a class="tab" routerLink="mes" routerLinkActive="on">Relatório</a>
        <a class="tab" routerLink="financeiro" routerLinkActive="on">Financeiro</a>
      </nav>
      <router-outlet />
    } @else {
      <div class="card">Filho não encontrado.</div>
    }
  `,
})
export class KidComponent {
  private readonly store = inject(StoreService);
  readonly id = input.required<string>();
  protected readonly grad = (c: string) => `linear-gradient(135deg, ${c}, color-mix(in srgb, ${c} 55%, #1e1b4b))`;
  protected readonly kid = computed(() => this.store.state().kids.find((k) => k.id === this.id()));
  protected readonly subtitle = computed(() => {
    const k = this.kid();
    if (!k) return '';
    const s = this.store.state(), today = ymd(new Date());
    const it = itemsOfDay(k, today), l = getLog(s, k.id, today);
    const done = it.filter((x) => l.r[x.id]).length;
    const info = streakInfo(s, k, today);
    return `${inVacation(k, today) ? 'Férias · ' : ''}${DN[weekday(today)]}: ${done}/${it.length} tarefas · ${streakLabel(info)} ${info.n === 1 ? 'dia' : 'dias'} seguidos`;
  });
}
