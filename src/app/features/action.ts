import { Component, OnInit, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService, authMessage, passwordProblem } from '../core/auth.service';
import { IconComponent } from '../ui/icon';
import { PasswordFieldComponent } from '../ui/password-field';

type View = 'loading' | 'verified' | 'reset' | 'reset-done' | 'recovered' | 'error';

/** Página que recebe os links dos e-mails (/acao?mode=...&oobCode=...). Configure em Authentication > Modelos > Personalizar URL de ação. */
@Component({
  selector: 'app-action-handler',
  imports: [IconComponent, PasswordFieldComponent],
  template: `
    <div class="card center-t">
      @switch (view()) {
        @case ('loading') { <div class="auth-ic big pulse"><app-icon name="mail" [size]="30" /></div><h1>Só um instante…</h1><p class="muted">Estamos validando o seu link.</p> }
        @case ('verified') {
          <div class="auth-ic big ok"><app-icon name="check" [size]="32" /></div>
          <h1>E-mail confirmado!</h1>
          <p class="muted">Tudo certo. Agora é só entrar no Nossi e continuar de onde parou.</p>
          <a class="btn primary block" href="/">Continuar para o Nossi</a>
        }
        @case ('reset') {
          <div class="auth-ic big"><app-icon name="lock" [size]="30" /></div>
          <h1>Criar nova senha</h1>
          <p class="muted">Para a conta <span class="chip">{{ email() }}</span></p>
          <div style="text-align:left">
            <app-password-field label="Nova senha" autocomplete="new-password" [meter]="true" placeholder="Pelo menos 10 caracteres" [(value)]="pw" (submitted)="save()" />
          </div>
          @if (error()) { <div class="alert" role="alert">{{ error() }}</div> }
          <button class="btn primary block" [disabled]="busy() || !pw()" (click)="save()">@if (busy()) { <span class="spin"></span> } Salvar nova senha</button>
        }
        @case ('reset-done') {
          <div class="auth-ic big ok"><app-icon name="check" [size]="32" /></div>
          <h1>Senha atualizada</h1>
          <p class="muted">Use a nova senha para entrar.</p>
          <a class="btn primary block" href="/">Ir para o login</a>
        }
        @case ('recovered') {
          <div class="auth-ic big ok"><app-icon name="check" [size]="32" /></div>
          <h1>E-mail restaurado</h1>
          <p class="muted">O e-mail da conta voltou ao endereço anterior. Se não foi você, redefina a senha.</p>
          <a class="btn primary block" href="/">Entrar</a>
        }
        @default {
          <div class="auth-ic big bad"><app-icon name="shield" [size]="30" /></div>
          <h1>Link inválido ou expirado</h1>
          <p class="muted">Os links dos e-mails valem por pouco tempo e só podem ser usados uma vez. Peça um novo na tela de login.</p>
          <a class="btn primary block" href="/">Voltar ao Nossi</a>
        }
      }
    </div>
  `,
})
export class ActionHandlerComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  protected readonly view = signal<View>('loading');
  protected readonly email = signal('');
  protected readonly pw = signal('');
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  private code = '';

  async ngOnInit() {
    const q = this.router.parseUrl(this.router.url).queryParams;
    this.code = String(q['oobCode'] ?? '');
    const mode = String(q['mode'] ?? '');
    if (!this.code) { this.view.set('error'); return; }
    try {
      if (mode === 'verifyEmail') { await this.auth.verifyEmailCode(this.code); this.view.set('verified'); }
      else if (mode === 'recoverEmail') { await this.auth.verifyEmailCode(this.code); this.view.set('recovered'); }
      else if (mode === 'resetPassword') { this.email.set(await this.auth.checkResetCode(this.code)); this.view.set('reset'); }
      else this.view.set('error');
    } catch { this.view.set('error'); }
  }

  protected async save() {
    this.error.set('');
    const problem = passwordProblem(this.pw());
    if (problem) { this.error.set(problem); return; }
    this.busy.set(true);
    try { await this.auth.confirmReset(this.code, this.pw()); this.view.set('reset-done'); }
    catch (e) { this.error.set(authMessage(e)); }
    finally { this.busy.set(false); }
  }
}
