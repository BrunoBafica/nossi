import { Component, computed, input } from '@angular/core';

export interface BarDatum { l: string; v: number | null; t?: string }

@Component({
  selector: 'app-bar-chart',
  template: `
    <svg class="ch" [attr.viewBox]="'0 0 ' + W + ' ' + height()" role="img" [attr.aria-label]="label()">
      @for (g of grid(); track g.v) {
        <line [attr.x1]="PL" [attr.x2]="W" [attr.y1]="g.y" [attr.y2]="g.y" class="ch-grid"/>
        <text [attr.x]="PL - 6" [attr.y]="g.y + 3" text-anchor="end">{{ g.v }}{{ unit() }}</text>
      }
      @for (b of bars(); track $index) {
        @if (b.h > 0) {
          <rect [attr.x]="b.x" [attr.y]="b.y" [attr.width]="b.w" [attr.height]="b.h" rx="3" [attr.fill]="color()">
            <title>{{ b.t }}</title>
          </rect>
        } @else if (b.empty) {
          <rect [attr.x]="b.x" [attr.y]="baseY() - 2" [attr.width]="b.w" height="2" class="ch-empty"><title>{{ b.t }}</title></rect>
        }
        @if (b.showLabel) { <text [attr.x]="b.x + b.w / 2" [attr.y]="height() - 4" text-anchor="middle">{{ b.l }}</text> }
      }
    </svg>
  `,
})
export class BarChartComponent {
  readonly data = input.required<BarDatum[]>();
  readonly color = input('var(--primary)');
  readonly max = input(100);
  readonly unit = input('%');
  readonly height = input(170);
  readonly label = input('Gráfico de barras');
  protected readonly W = 640;
  protected readonly PL = 34;
  private readonly PT = 8;
  private readonly PB = 20;
  protected readonly baseY = computed(() => this.height() - this.PB);
  protected readonly grid = computed(() => {
    const top = this.max(), h = this.baseY() - this.PT;
    return [0, top / 2, top].map((v) => ({ v: Math.round(v), y: this.baseY() - (v / top) * h }));
  });
  protected readonly bars = computed(() => {
    const d = this.data(), n = Math.max(d.length, 1), slot = (this.W - this.PL) / n, w = Math.max(slot * 0.68, 2);
    const h = this.baseY() - this.PT, step = Math.max(1, Math.ceil(n / 10));
    return d.map((x, i) => {
      const bh = x.v == null ? 0 : (Math.min(x.v, this.max()) / this.max()) * h;
      return {
        l: x.l, w, h: bh, x: this.PL + i * slot + (slot - w) / 2, y: this.baseY() - bh,
        empty: x.v === 0 || x.v == null, showLabel: i % step === 0,
        t: x.t ?? `${x.l}: ${x.v == null ? 'sem tarefas' : x.v + this.unit()}`,
      };
    });
  });
}
