import { AfterViewInit, Component, ElementRef, inject, model, output, signal } from '@angular/core';

@Component({
  selector: 'app-otp-input',
  template: `
    <div class="otp" (paste)="onPaste($event)">
      @for (i of idx; track i) {
        <input type="text" inputmode="numeric" maxlength="1" [attr.autocomplete]="i === 0 ? 'one-time-code' : 'off'"
               [value]="digits()[i]" [attr.aria-label]="'Dígito ' + (i + 1) + ' de 6'"
               (input)="onInput(i, $event)" (keydown)="onKey(i, $event)" (focus)="select($event)">
      }
    </div>
  `,
})
export class OtpInputComponent implements AfterViewInit {
  readonly value = model('');
  readonly complete = output<string>();
  protected readonly idx = [0, 1, 2, 3, 4, 5];
  protected readonly digits = signal<string[]>(['', '', '', '', '', '']);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  ngAfterViewInit() { this.box(0)?.focus(); }
  private box(i: number) { return this.host.nativeElement.querySelectorAll('input')[i] as HTMLInputElement | undefined; }
  protected select(e: Event) { (e.target as HTMLInputElement).select(); }

  private commit(d: string[]) {
    this.digits.set(d);
    const v = d.join('');
    this.value.set(v);
    if (v.length === 6) this.complete.emit(v);
  }

  protected onInput(i: number, e: Event) {
    const el = e.target as HTMLInputElement;
    const v = el.value.replace(/\D/g, '').slice(-1);
    el.value = v;
    const d = [...this.digits()];
    d[i] = v;
    this.commit(d);
    if (v && i < 5) this.box(i + 1)?.focus();
  }

  protected onKey(i: number, e: KeyboardEvent) {
    if (e.key === 'Backspace' && !this.digits()[i] && i > 0) { this.box(i - 1)?.focus(); }
    else if (e.key === 'ArrowLeft' && i > 0) this.box(i - 1)?.focus();
    else if (e.key === 'ArrowRight' && i < 5) this.box(i + 1)?.focus();
  }

  protected onPaste(e: ClipboardEvent) {
    const t = (e.clipboardData?.getData('text') ?? '').replace(/\D/g, '').slice(0, 6);
    if (!t) return;
    e.preventDefault();
    const d = ['', '', '', '', '', ''];
    [...t].forEach((c, i) => (d[i] = c));
    this.commit(d);
    this.box(Math.min(t.length, 5))?.focus();
  }
}
