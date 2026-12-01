import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { AuthService, authMessage } from '../core/auth.service';
import { IconComponent } from '../ui/icon';

@Component({
  selector: 'app-verify-email',
  imports: [IconComponent],
  template: `
    <div class="card center-t">
      <div class="auth-ic big pulse"><app-icon name="mail" [size]="30" /></div>
      <h1>Confirme seu e-mail</h1>
      <p class="muted">Enviamos um link de confirmação para</p>
      <p><span class="chip">{{ auth.user()?.email }}</span></p>
      <ol class="how">
        <li><span class="num">1</span> Abra o e-mail (veja o spam, se não achar)</li>
        <li><span class="num">2</span> Toque no link de confirmação</li>
        <li><span class="num">3</span> Volte aqui — a tela atualiza sozinha</li>
      </ol>
      @if (msg()) { <p [class]="isError() ? 'neg' : 'pos'" role="status">{{ msg() }}</p> }
      <button class="btn primary block" (click)="check()">Já confirmei</button>
      <div class="row" style="justify-content:center">
        <button class="btn sm" [disabled]="cooldown() > 0" (click)="resend()">
          {{ cooldown() > 0 ? 'Reenviar em ' + cooldown() + 's' : 'Reenviar e-mail' }}
        </button>
        <button class="btn sm" (click)="auth.logout()">Usar outra conta</button>
      </div>
    </div>
  `,
})
export class VerifyEmailComponent implements OnInit, OnDestroy {
  protected readonly auth = inject(AuthService);
  protected readonly msg = signal('');
  protected readonly isError = signal(false);
  protected readonly cooldown = signal(0);
  private poll?: ReturnType<typeof setInterval>;
  private tick?: ReturnType<typeof setInterval>;

  ngOnInit() { this.poll = setInterval(() => void this.auth.refresh().catch(() => undefined), 4000); }
  ngOnDestroy() { clearInterval(this.poll); clearInterval(this.tick); }

  protected async check() {
    this.isError.set(false);
    try {
      await this.auth.refresh();
      if (this.auth.status() === 'unverified') this.msg.set('Ainda não confirmado. Toque no link do e-mail primeiro.');
    } catch (e) { this.isError.set(true); this.msg.set(authMessage(e)); }
  }

  protected async resend() {
    try {
      await this.auth.resendVerification();
      this.isError.set(false); this.msg.set('E-mail reenviado.');
      this.cooldown.set(60);
      clearInterval(this.tick);
      this.tick = setInterval(() => { this.cooldown.update((c) => Math.max(0, c - 1)); if (!this.cooldown()) clearInterval(this.tick); }, 1000);
    } catch (e) { this.isError.set(true); this.msg.set(authMessage(e)); }
  }
}
