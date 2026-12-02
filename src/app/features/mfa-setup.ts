import { Component, OnInit, inject, signal } from '@angular/core';
import { TotpSecret } from 'firebase/auth';
import QRCode from 'qrcode';
import { AuthService, authMessage } from '../core/auth.service';
import { IconComponent } from '../ui/icon';
import { OtpInputComponent } from '../ui/otp-input';

@Component({
  selector: 'app-mfa-setup',
  imports: [IconComponent, OtpInputComponent],
  template: `
    <div class="card">
      <div class="auth-ic"><app-icon name="shield" [size]="26" /></div>
      <h1>Proteja sua conta</h1>
      <p class="muted" style="margin:4px 0 16px">Ative a verificação em duas etapas. É rápido e protege os dados da sua família.</p>

      <div class="how" style="margin-top:0">
        <div class="stp"><span class="num">1</span> Instale um app autenticador (Google Authenticator, Microsoft Authenticator, Authy…)</div>
        <div class="stp"><span class="num">2</span> Escaneie o QR code ou digite a chave</div>
      </div>
      <div class="qr">
        @if (qr()) { <img [src]="qr()" alt="QR code do autenticador" width="176" height="176"> }
        @else if (!error()) { <span class="muted">Gerando QR code…</span> }
        @if (secret(); as s) {
          <div class="sm muted" style="margin-top:8px">Ou digite a chave:</div>
          <code>{{ s.secretKey }}</code>
          <div class="sm" style="margin-top:6px"><a [href]="url()">Abrir no app autenticador (celular)</a></div>
        }
      </div>
      <div class="how"><div class="stp"><span class="num">3</span> Digite o código de 6 dígitos que o app mostrar</div></div>
      <app-otp-input [(value)]="code" (complete)="confirm()" />
      @if (error()) { <div class="alert" role="alert">{{ error() }}</div> }
      <button class="btn primary block" [disabled]="busy() || !secret() || code().length < 6" (click)="confirm()">
        @if (busy()) { <span class="spin"></span> } Ativar e continuar
      </button>
      <div class="row" style="justify-content:center"><button class="btn sm" (click)="auth.logout()">Sair</button></div>
    </div>
  `,
})
export class MfaSetupComponent implements OnInit {
  protected readonly auth = inject(AuthService);
  protected readonly secret = signal<TotpSecret | null>(null);
  protected readonly qr = signal('');
  protected readonly url = signal('');
  protected readonly code = signal('');
  protected readonly error = signal('');
  protected readonly busy = signal(false);

  async ngOnInit() {
    try {
      const s = await this.auth.startTotpEnrollment();
      const url = s.generateQrCodeUrl(this.auth.user()?.email ?? 'conta', 'Nossi');
      this.secret.set(s);
      this.url.set(url);
      this.qr.set(await QRCode.toDataURL(url, { width: 176, margin: 1 }));
    } catch (e) {
      const code = (e as { code?: string }).code;
      this.error.set(code === 'auth/operation-not-allowed'
        ? 'A verificação em duas etapas (TOTP) ainda não foi habilitada no Firebase.'
        : authMessage(e));
    }
  }

  protected async confirm() {
    const s = this.secret();
    if (!s || this.busy() || this.code().length < 6) return;
    this.busy.set(true); this.error.set('');
    try { await this.auth.finishTotpEnrollment(s, this.code().trim()); }
    catch (e) { this.error.set(authMessage(e)); }
    finally { this.busy.set(false); }
  }
}
