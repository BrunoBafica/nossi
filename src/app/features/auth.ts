import { Component, computed, inject, signal } from '@angular/core';
import { AuthService, authMessage, passwordProblem } from '../core/auth.service';
import { inviteFromUrl } from '../core/invite-link';
import { FieldComponent } from '../ui/field';
import { IconComponent } from '../ui/icon';
import { OtpInputComponent } from '../ui/otp-input';
import { PasswordFieldComponent } from '../ui/password-field';

type Mode = 'login' | 'register' | 'reset';

@Component({
  selector: 'app-auth',
  imports: [FieldComponent, PasswordFieldComponent, OtpInputComponent, IconComponent],
  template: `
    @if (auth.mfaResolver()) {
      <div class="card">
        <div class="auth-ic"><app-icon name="smartphone" [size]="26" /></div>
        <h1>Verificação em duas etapas</h1>
        <p class="muted">Digite o código de 6 dígitos do seu app autenticador.</p>
        <app-otp-input [(value)]="code" (complete)="confirmCode()" />
        @if (error()) { <p class="neg center-t" role="alert">{{ error() }}</p> }
        <button class="btn primary block" [disabled]="busy() || code().length < 6" (click)="confirmCode()">
          @if (busy()) { <span class="spin"></span> } Confirmar
        </button>
        <div class="row" style="justify-content:center"><button class="btn sm" (click)="auth.cancelMfa()">Voltar ao login</button></div>
      </div>
    } @else {
      <div class="card">
        <h1>{{ title() }}</h1>
        <p class="muted" style="margin:4px 0 0">{{ subtitle() }}</p>

        @if (mode() !== 'reset') {
          <div class="seg" role="tablist">
            <button type="button" role="tab" [class.on]="mode() === 'login'" (click)="go('login')">Entrar</button>
            <button type="button" role="tab" [class.on]="mode() === 'register'" (click)="go('register')">Criar conta</button>
          </div>
        }

        @if (mode() === 'register') { <app-field label="Seu nome" icon="user" autocomplete="name" placeholder="Como devemos chamar você?" [(value)]="name" /> }
        <app-field label="E-mail" icon="mail" type="email" autocomplete="email" placeholder="voce@exemplo.com" [(value)]="email" (submitted)="submit()" />
        @if (mode() !== 'reset') {
          <app-password-field [autocomplete]="mode() === 'login' ? 'current-password' : 'new-password'"
            [meter]="mode() === 'register'" placeholder="Sua senha" [(value)]="password" (submitted)="submit()" />
        }
        @if (mode() === 'register') { <p class="muted sm">Mínimo de 10 caracteres, com letras e números. Enviaremos um link para confirmar seu e-mail.</p> }
        @if (mode() === 'login') { <div class="right"><button type="button" class="link" (click)="go('reset')">Esqueci a senha</button></div> }

        @if (error()) { <div class="alert" role="alert" style="margin:12px 0 0">{{ error() }}</div> }
        @if (info()) { <div class="note" style="margin:12px 0 0"><app-icon name="check" /> {{ info() }}</div> }

        <button class="btn primary block" style="margin-top:16px" [disabled]="busy()" (click)="submit()">
          @if (busy()) { <span class="spin"></span> } {{ cta() }}
        </button>
        @if (mode() === 'reset') { <div class="row" style="justify-content:center"><button type="button" class="link" (click)="go('login')">Voltar ao login</button></div> }
        <p class="muted sm center-t" style="margin:16px 0 0"><app-icon name="shield" [size]="13" /> Conexão protegida · verificação em duas etapas</p>
      </div>
    }
  `,
})
export class AuthComponent {
  protected readonly auth = inject(AuthService);
  /** Vindo de um link de convite (?convite=email): já abre em "Criar conta" com o e-mail preenchido. */
  private readonly invited = inviteFromUrl();
  protected readonly mode = signal<Mode>(this.invited ? 'register' : 'login');
  protected readonly name = signal('');
  protected readonly email = signal(this.invited);
  protected readonly password = signal('');
  protected readonly code = signal('');
  protected readonly error = signal('');
  protected readonly info = signal('');
  protected readonly busy = signal(false);

  protected readonly title = computed(() => ({ login: 'Bem-vindo de volta', register: 'Crie sua conta', reset: 'Redefinir senha' })[this.mode()]);
  protected readonly subtitle = computed(() => ({
    login: 'Entre para acompanhar a rotina dos seus filhos.',
    register: 'Leva menos de 2 minutos.',
    reset: 'Informe seu e-mail e enviaremos um link.',
  })[this.mode()]);
  protected readonly cta = computed(() => ({ login: 'Entrar', register: 'Criar conta', reset: 'Enviar link de redefinição' })[this.mode()]);

  protected go(m: Mode) { this.mode.set(m); this.error.set(''); this.info.set(''); }

  protected async confirmCode() {
    if (this.busy() || this.code().length < 6) return;
    this.error.set(''); this.busy.set(true);
    try { await this.auth.completeMfaLogin(this.code().trim()); }
    catch (e) { this.error.set(authMessage(e)); }
    finally { this.busy.set(false); }
  }

  protected async submit() {
    const email = this.email().trim();
    this.error.set(''); this.info.set('');
    if (!email) { this.error.set('Informe o e-mail.'); return; }
    if (this.mode() === 'register') {
      if (!this.name().trim()) { this.error.set('Informe seu nome.'); return; }
      const problem = passwordProblem(this.password());
      if (problem) { this.error.set(problem); return; }
    }
    this.busy.set(true);
    try {
      if (this.mode() === 'login') await this.auth.login(email, this.password());
      else if (this.mode() === 'register') await this.auth.register(this.name(), email, this.password());
      else {
        await this.auth.resetPassword(email).catch(() => undefined); // não revela se o e-mail existe
        this.info.set('Se o e-mail estiver cadastrado, você receberá um link para redefinir a senha.');
      }
    } catch (e) { this.error.set(authMessage(e)); }
    finally { this.busy.set(false); }
  }
}
