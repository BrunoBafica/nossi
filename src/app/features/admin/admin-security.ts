import { Component, inject, signal } from '@angular/core';
import { AuthService } from '../../core/auth.service';
import { ToastService } from '../../core/toast.service';
import { IconComponent } from '../../ui/icon';

@Component({
  imports: [IconComponent],
  template: `
    <div class="page-h"><div><h1>Segurança do administrador</h1><div class="sub">Sua conta e as proteções do painel</div></div></div>
    <div class="grid2">
      <div class="card"><h3>Sua conta</h3>
        <p style="margin:0">{{ auth.user()?.email }}</p>
        <p class="muted sm"><app-icon name="shield" [size]="14" /> E-mail verificado · verificação em duas etapas ativa · senha temporária já trocada.</p>
        <div class="row">
          <button class="btn" [disabled]="sent()" (click)="reset()">Enviar e-mail para trocar a senha</button>
          <button class="btn" (click)="auth.logout()"><app-icon name="logout" [size]="16" /> Sair</button>
        </div>
      </div>
      <div class="card"><h3>Proteções ativas</h3>
        <div class="list">
          <div class="li"><app-icon name="check" [size]="16" /><div class="grow">Papel de admin só pode ser concedido pelo script com credencial de serviço (nunca pelo app).</div></div>
          <div class="li"><app-icon name="check" [size]="16" /><div class="grow">Acesso aos dados do sistema bloqueado pelas regras do Firestore até a troca da senha temporária.</div></div>
          <div class="li"><app-icon name="check" [size]="16" /><div class="grow">Painel somente leitura, exceto suspender/reativar e anotar (cada ação vai para a auditoria imutável).</div></div>
          <div class="li"><app-icon name="check" [size]="16" /><div class="grow">2FA obrigatório no login.</div></div>
        </div>
      </div>
    </div>
  `,
})
export class AdminSecurityComponent {
  protected readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  protected readonly sent = signal(false);
  protected async reset() {
    const e = this.auth.user()?.email;
    if (!e) return;
    await this.auth.resetPassword(e);
    this.sent.set(true);
    this.toast.ok('Enviamos o link de redefinição para o seu e-mail.');
  }
}
