import { Component, computed, input, model, output, signal } from '@angular/core';
import { inputValue } from '../core/date-utils';
import { IconComponent } from './icon';

export function passwordStrength(p: string): number {
  if (!p) return 0;
  let s = 0;
  if (p.length >= 10) s++;
  if (p.length >= 14) s++;
  if (/[A-Z]/.test(p) && /[a-z]/.test(p)) s++;
  if (/\d/.test(p) && /[^A-Za-z0-9]/.test(p)) s++;
  return Math.max(1, s);
}
const LABELS = ['', 'Fraca', 'Razoável', 'Boa', 'Forte'];

@Component({
  selector: 'app-password-field',
  imports: [IconComponent],
  template: `
    <label class="fld">
      <span class="lbl">{{ label() }}</span>
      <span class="inp">
        <app-icon name="lock" [size]="16" />
        <input [type]="shown() ? 'text' : 'password'" [placeholder]="placeholder()" [value]="value()"
               [attr.autocomplete]="autocomplete()" (input)="value.set(val($event))" (keyup.enter)="submitted.emit()">
        <button type="button" class="eye" [attr.aria-label]="shown() ? 'Ocultar senha' : 'Mostrar senha'" (click)="shown.set(!shown())">
          <app-icon [name]="shown() ? 'eyeoff' : 'eye'" [size]="16" />
        </button>
      </span>
    </label>
    @if (meter() && value()) {
      <div class="meter" [attr.data-l]="level()" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
      <div class="sm muted" style="margin-top:4px">Força da senha: <b>{{ text() }}</b></div>
    }
  `,
})
export class PasswordFieldComponent {
  readonly label = input('Senha');
  readonly placeholder = input('');
  readonly autocomplete = input('current-password');
  readonly meter = input(false);
  readonly value = model('');
  readonly submitted = output<void>();
  protected readonly shown = signal(false);
  protected readonly val = inputValue;
  protected readonly level = computed(() => passwordStrength(this.value()));
  protected readonly text = computed(() => LABELS[this.level()]);
}
