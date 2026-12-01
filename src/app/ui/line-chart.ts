import { Component, computed, input } from '@angular/core';

export interface LinePoint { l: string; v: number | null }

@Component({
  selector: 'app-line-chart',
  template: `
    <svg class="ch" [attr.viewBox]="'0 0 ' + W + ' ' + H" role="img" [attr.aria-label]="label()">
      <line [attr.x1]="PL" [attr.x2]="W - PR" [attr.y1]="zeroY()" [attr.y2]="zeroY()" class="ch-grid"/>
      <text [attr.x]="PL - 6" [attr.y]="PT + 4" text-anchor="end">{{ fmt(max()) }}</text>
      <text [attr.x]="PL - 6" [attr.y]="zeroY() + 3" text-anchor="end">0</text>
      @if (min() < 0) { <text [attr.x]="PL - 6" [attr.y]="H - PB" text-anchor="end">{{ fmt(min()) }}</text> }
      @if (area()) { <path [attr.d]="area()" [attr.fill]="color()" opacity="0.12"/> }
      @if (path()) { <path [attr.d]="path()" fill="none" [attr.stroke]="color()" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/> }
      @for (p of dots(); track $index) {
        <circle [attr.cx]="p.x" [attr.cy]="p.y" r="3" [attr.fill]="color()"><title>{{ p.t }}</title></circle>
      }
      @for (t of ticks(); track t.x) { <text [attr.x]="t.x" [attr.y]="H - 4" text-anchor="middle">{{ t.l }}</text> }
    </svg>
  `,
})
export class LineChartComponent {
  readonly data = input.required<LinePoint[]>();
  readonly color = input('var(--primary)');
  readonly label = input('Gráfico de linha');
  protected readonly W = 640;
  protected readonly H = 170;
  protected readonly PL = 44;
  protected readonly PR = 10;
  protected readonly PT = 10;
  protected readonly PB = 20;

  private readonly vals = computed(() => this.data().filter((p) => p.v != null).map((p) => p.v as number));
  protected readonly min = computed(() => Math.min(0, ...this.vals()));
  protected readonly max = computed(() => { const m = Math.max(0, ...this.vals()); return m === this.min() ? m + 1 : m; });
  private readonly y = (v: number) => this.PT + ((this.max() - v) / (this.max() - this.min())) * (this.H - this.PT - this.PB);
  private readonly x = (i: number) => this.PL + (i * (this.W - this.PL - this.PR)) / Math.max(this.data().length - 1, 1);
  protected readonly zeroY = computed(() => this.y(0));
  protected readonly fmt = (c: number) => { const v = c / 100; return Math.abs(v) >= 1000 ? (v / 1000).toFixed(1) + 'k' : v.toFixed(0); };

  private readonly pts = computed(() =>
    this.data().map((p, i) => ({ i, p })).filter((o) => o.p.v != null)
      .map((o) => ({ x: this.x(o.i), y: this.y(o.p.v as number), l: o.p.l, v: o.p.v as number })));
  protected readonly path = computed(() => this.pts().map((q, i) => `${i ? 'L' : 'M'}${q.x.toFixed(1)},${q.y.toFixed(1)}`).join(' '));
  protected readonly area = computed(() => {
    const p = this.pts();
    if (p.length < 2) return '';
    return `${this.path()} L${p[p.length - 1].x.toFixed(1)},${this.zeroY().toFixed(1)} L${p[0].x.toFixed(1)},${this.zeroY().toFixed(1)} Z`;
  });
  protected readonly dots = computed(() => {
    const p = this.pts();
    return p.length ? [p[p.length - 1]].map((q) => ({ ...q, t: `${q.l}: ${(q.v / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}` })) : [];
  });
  protected readonly ticks = computed(() => {
    const n = this.data().length, step = Math.max(1, Math.ceil(n / 8));
    return this.data().map((p, i) => ({ x: this.x(i), l: p.l, i })).filter((t) => t.i % step === 0);
  });
}
