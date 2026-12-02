import { Component, computed, input } from '@angular/core';

@Component({
  selector: 'app-ring',
  template: `
    <svg [attr.width]="size()" [attr.height]="size()" viewBox="0 0 100 100" role="img" [attr.aria-label]="value() + '%'">
      <circle cx="50" cy="50" r="42" fill="none" stroke-width="10" class="ring-bg"/>
      <circle cx="50" cy="50" r="42" fill="none" stroke-width="10" stroke-linecap="round" transform="rotate(-90 50 50)"
              [attr.stroke]="color()" [attr.stroke-dasharray]="dash()"/>
      <text x="50" y="56" text-anchor="middle" class="ring-t">{{ value() }}%</text>
    </svg>
  `,
  host: { style: 'display:inline-flex' },
})
export class RingComponent {
  readonly value = input(0);
  readonly size = input(88);
  readonly color = input('var(--primary)');
  protected readonly dash = computed(() => {
    const c = 2 * Math.PI * 42;
    const v = Math.max(0, Math.min(100, this.value()));
    return `${(c * v) / 100} ${c}`;
  });
}
