import { Component, inject } from '@angular/core';
import { ToastService } from '../core/toast.service';
import { IconComponent } from './icon';

@Component({
  selector: 'app-toasts',
  imports: [IconComponent],
  template: `
    <div class="toasts" aria-live="polite">
      @for (t of toast.items(); track t.id) {
        <div class="toast" [class.err]="t.kind === 'error'" role="status">
          <app-icon [name]="t.kind === 'error' ? 'x' : 'check'" [size]="16" /> <span>{{ t.text }}</span>
          <button type="button" aria-label="Fechar" (click)="toast.dismiss(t.id)"><app-icon name="x" [size]="14" /></button>
        </div>
      }
    </div>
  `,
})
export class ToastsComponent {
  protected readonly toast = inject(ToastService);
}
