import { AfterViewInit, Component, ElementRef, computed, inject, input, output } from '@angular/core';
import { PRIVACY, TERMS, TERMS_VERSION } from '../core/legal';

@Component({
  selector: 'app-legal-dialog',
  template: `
    <div class="overlay" (click)="closed.emit()" (keydown.escape)="closed.emit()" role="presentation">
      <div class="dialog" role="dialog" aria-modal="true" tabindex="-1" [attr.aria-label]="title()" (click)="$event.stopPropagation()" (keydown.escape)="closed.emit()">
        <h2>{{ title() }}</h2>
        <p class="muted sm">Versão {{ version }} · modelo-base, revisar com assessoria jurídica antes de publicar.</p>
        @for (s of sections(); track s.h) {
          <h3 style="margin-top:14px">{{ s.h }}</h3>
          @for (p of s.p; track p) { <p class="sm" style="margin:0 0 6px">{{ p }}</p> }
        }
        <div class="row" style="justify-content:flex-end"><button class="btn primary" (click)="closed.emit()">Fechar</button></div>
      </div>
    </div>
  `,
})
export class LegalDialogComponent implements AfterViewInit {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  ngAfterViewInit() { (this.host.nativeElement.querySelector('.dialog') as HTMLElement | null)?.focus(); }
  readonly kind = input.required<'privacy' | 'terms'>();
  readonly closed = output<void>();
  protected readonly version = TERMS_VERSION;
  protected readonly title = computed(() => (this.kind() === 'privacy' ? 'Política de Privacidade' : 'Termos de Uso'));
  protected readonly sections = computed(() => (this.kind() === 'privacy' ? PRIVACY : TERMS));
}
