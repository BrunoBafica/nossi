import { Component, computed, inject, signal } from '@angular/core';
import { adminPasswordProblem } from '../../core/admin-metrics';
import { AdminService } from '../../core/admin.service';
import { AuthService, authMessage } from '../../core/auth.service';
import { IconComponent } from '../../ui/icon';
import { PasswordFieldComponent } from '../../ui/password-field';

/** Troca obrigatória da senha temporária — bloqueia o painel até concluir. */
@Component({
  selector: 'app-admin-password',
  imports: [PasswordFieldComponent, IconComponent],
  template: `
    <div class="card">
      <div class="auth-ic"><app-icon name="lock" [size]="26" /></div>
      <h1>Defina sua nova senha</h1>
      <p class="muted">Este é seu primeiro acesso de administrador. Por segurança, é obrigatório trocar a senha temporária antes de continuar.</p>
      <app-password-field label="Senha temporária" autocomplete="current-password" placeholder="A que você recebeu" [(value)]="current" />
      <app-password-field label="Nova senha" autocomplete="new-password" [meter]="true" placeholder="Mínimo de 12 caracteres" [(value)]="next" />
      <app-password-field label="Repita a nova senha" autocomplete="new-password" placeholder="Repita a nova senha" [(value)]="again" (submitted)="save()" />
      <p class="muted sm">12+ caracteres, com maiúsculas, minúsculas, número e símbolo. Depois você cadastrará o autenticador (2FA).</p>
      @if (error()) { <div class="alert" role="alert">{{ error() }}</div> }
      <button class="btn primary block" [disabled]="busy() || !filled()" (click)="save()">
        @if (busy()) { <span class="spin"></span> } Salvar e continuar
      </button>
      <div class="row" style="justify-content:center"><button class="btn sm" (click)="auth.logout()">Sair</button></div>
    </div>
  `,
})
export class AdminPasswordComponent {
  protected readonly auth = inject(AuthService);
  private readonly admin = inject(AdminService);
  protected readonly current = signal('');
  protected readonly next = signal('');
  protected readonly again = signal('');
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly filled = computed(() => !!this.current() && !!this.next() && !!this.again());

  async save() {
    this.error.set('');
    const problem = adminPasswordProblem(this.next(), this.current());
    if (problem) { this.error.set(problem); return; }
    if (this.next() !== this.again()) { this.error.set('As senhas novas não conferem.'); return; }
    this.busy.set(true);
    try { await this.admin.changeTemporaryPassword(this.current(), this.next()); }
    catch (e) { this.error.set(authMessage(e)); }
    finally { this.busy.set(false); }
  }
}
