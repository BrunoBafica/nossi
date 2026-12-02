import { Component, input, model, output } from '@angular/core';
import { inputValue } from '../core/date-utils';
import { IconComponent, IconName } from './icon';

@Component({
  selector: 'app-field',
  imports: [IconComponent],
  template: `
    <label class="fld">
      <span class="lbl">{{ label() }}</span>
      <span class="inp">
        <app-icon [name]="icon()" [size]="16" />
        <input [type]="type()" [placeholder]="placeholder()" [value]="value()" [attr.autocomplete]="autocomplete()"
               (input)="value.set(val($event))" (keyup.enter)="submitted.emit()">
      </span>
    </label>
  `,
})
export class FieldComponent {
  readonly label = input.required<string>();
  readonly icon = input<IconName>('user');
  readonly type = input('text');
  readonly placeholder = input('');
  readonly autocomplete = input('off');
  readonly value = model('');
  readonly submitted = output<void>();
  protected readonly val = inputValue;
}
