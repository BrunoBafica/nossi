import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { AuthService, authMessage } from '../core/auth.service';
import { mailProvider } from '../core/mail-link';

@Component({
  selector: 'app-verify-email',
  template: `
    <div class="card center-t verify">
      <div class="mail-art" aria-hidden="true">
        <svg viewBox="0 0 120 120" width="112" height="112">
          <defs><linearGradient id="vg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4338CA"/><stop offset=".55" stop-color="#7C3AED"/><stop offset="1" stop-color="#DB2777"/></linearGradient></defs>
          <rect x="10" y="22" width="100" height="76" rx="20" fill="url(#vg)"/>
          <path d="M22 40l38 28 38-28" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
          <circle cx="98" cy="30" r="17" fill="#FBBF24"/>
          <path d="M90 30l6 6 11-12" fill="none" stroke="#3b2a00" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      </div>
      <h1>Falta só confirmar seu e-mail</h1>
      <p class="muted">Enviamos um link de confirmação para</p>
      <p><span class="chip">{{ auth.user()?.email }}</span></p>

      @if (mail(); as m) {
        <a class="btn primary block" [href]="m.url" target="_blank" rel="noopener">Abrir {{ m.name }}</a>
      }

      <ol class="how">
        <li><span class="num">1</span><span>Abra o e-mail do <b>Nossi</b></span></li>
        <li><span class="num">2</span><span>Toque em <b>Confirmar meu e-mail</b></span></li>
        <li><span class="num">3</span><span>Volte aqui. A tela avança sozinha</span></li>
      </ol>

      <div class="waiting" role="status"><span class="dots" aria-hidden="true"><i></i><i></i><i></i></span> Aguardando a confirmação</div>
      @if (msg()) { <p [class]="isError() ? 'neg' : 'pos'" role="status">{{ msg() }}</p> }

      <button class="btn block" [class.primary]="!mail()" (click)="check()">Já confirmei</button>
      <div class="row" style="justify-content:center">
        <button class="btn sm" [disabled]="cooldown() > 0" (click)="resend()">
          {{ cooldown() > 0 ? 'Reenviar em ' + cooldown() + 's' : 'Reenviar e-mail' }}
        </button>
        <button class="btn sm" (click)="auth.logout()">Usar outra conta</button>
      </div>
      <p class="muted sm tip">Não chegou? Veja o spam e as promoções. O remetente é o Nossi.</p>
    </div>
  `,
})
export class VerifyEmailComponent implements OnInit, OnDestroy {
  protected readonly auth = inject(AuthService);
  protected readonly msg = signal('');
  protected readonly isError = signal(false);
  protected readonly cooldown = signal(0);
  protected readonly mail = computed(() => mailProvider(this.auth.user()?.email));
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
