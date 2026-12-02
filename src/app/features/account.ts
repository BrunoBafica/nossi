import { Component, inject, signal } from '@angular/core';
import { AuthService } from '../core/auth.service';
import { downloadText } from '../core/csv';
import { inputValue } from '../core/date-utils';
import { FamilyService } from '../core/family.service';
import { inviteLink, inviteMessage, mailtoUrl, telegramUrl, whatsappUrl } from '../core/invite-link';
import { ToastService } from '../core/toast.service';
import { IconComponent } from '../ui/icon';
import { LegalDialogComponent } from '../ui/legal-dialog';

@Component({
  imports: [IconComponent, LegalDialogComponent],
  template: `
    <div class="page-h"><div><h1>Conta</h1><div class="sub">Acesso, família e privacidade</div></div></div>
    <div class="grid2">
      <div class="card">
        <h3>Seus dados</h3>
        <p style="margin:0">{{ auth.user()?.displayName }}</p>
        <p class="muted" style="margin:0 0 8px">{{ auth.user()?.email }}</p>
        <p class="muted sm"><app-icon name="shield" [size]="14" /> E-mail verificado · verificação em duas etapas ativa.</p>
        <div class="row"><button class="btn" (click)="auth.logout()"><app-icon name="logout" [size]="16" /> Sair</button></div>
      </div>

      <div class="card">
        <h3>Família</h3>
        @if (family.isOwner()) {
          <div class="row" style="margin-top:0">
            <input type="text" maxlength="80" [value]="family.name()" (change)="rename($event)" aria-label="Nome da família">
          </div>
        } @else { <p style="margin:0 0 8px"><b>{{ family.name() }}</b></p> }
        <div class="list">
          @for (m of family.members(); track m.uid) {
            <div class="li">
              <span class="av sm" style="background:var(--primary)">{{ m.n.charAt(0).toUpperCase() }}</span>
              <div class="grow"><div>{{ m.n }} @if (m.me) { <span class="muted sm">(você)</span> }</div><div class="muted sm">{{ m.e }}</div></div>
              @if (m.owner) { <span class="badge">Dono</span> }
              @else if (family.isOwner()) { <button class="btn sm danger" (click)="remove(m.uid, m.n)">Remover</button> }
            </div>
          }
        </div>
        @if (!family.isOwner()) { <div class="row"><button class="btn sm danger" (click)="leave()">Sair da família</button></div> }
      </div>

      <div class="card">
        <h3>Convidar alguém</h3>
        <p class="muted sm">Gere o convite e envie o link pelo WhatsApp, Telegram ou e-mail. A pessoa cria a conta com o e-mail convidado, confirma o endereço e entra na família. O convite vale por 7 dias. O Nossi não envia a mensagem sozinho.</p>
        <div class="row" style="margin-top:0"><input type="email" placeholder="E-mail do convidado" [value]="email()" (input)="email.set(val($event))"></div>
        <button class="btn primary" (click)="invite()">Gerar convite</button>
        @for (i of family.invites(); track i.email) {
          <div class="li" style="flex-wrap:wrap">
            <div class="grow"><div>{{ i.email }}</div><div class="muted sm">{{ expiry(i.expiresAt) }}</div></div>
            <button class="btn sm" (click)="share.set(share() === i.email ? '' : i.email)">{{ share() === i.email ? 'Fechar' : 'Enviar' }}</button>
            <button class="btn sm" (click)="cancel(i.email)">Cancelar</button>
            @if (share() === i.email) {
              <div class="sharebox">
                <p class="muted sm" style="margin:0 0 8px">Escolha como enviar o convite:</p>
                <div class="row" style="margin:0">
                  <a class="btn sm" [href]="wa(i.email)" target="_blank" rel="noopener">WhatsApp</a>
                  <a class="btn sm" [href]="tg(i.email)" target="_blank" rel="noopener">Telegram</a>
                  <a class="btn sm" [href]="mail(i.email)">E-mail</a>
                  <button class="btn sm" (click)="copy(i.email)">Copiar mensagem</button>
                  @if (canShare) { <button class="btn sm" (click)="native(i.email)">Outros apps…</button> }
                </div>
              </div>
            }
          </div>
        }
      </div>

      <div class="card">
        <h3>Privacidade e dados</h3>
        <div class="row" style="margin-top:0">
          <button class="btn sm" (click)="legal.set('privacy')">Política de Privacidade</button>
          <button class="btn sm" (click)="legal.set('terms')">Termos de Uso</button>
        </div>
        <p class="muted sm">Baixe uma cópia de todos os dados da família (JSON). Valores em centavos.</p>
        <button class="btn" [disabled]="busy()" (click)="exportData()"><app-icon name="download" [size]="16" /> Baixar meus dados</button>
      </div>
    </div>

    <div class="card danger-zone" style="margin-top:16px">
      <h3 class="neg">Zona de perigo</h3>
      <p class="muted sm">Ações permanentes. Para confirmar, digite <b>EXCLUIR</b>.</p>
      <div class="row" style="margin-top:0"><input type="text" placeholder="EXCLUIR" [value]="confirm()" (input)="confirm.set(val($event))"></div>
      <div class="row">
        @if (family.isOwner()) { <button class="btn danger" [disabled]="confirm() !== 'EXCLUIR' || busy()" (click)="deleteFamily()">Excluir a família e todos os dados</button> }
        <button class="btn danger" [disabled]="confirm() !== 'EXCLUIR' || busy()" (click)="deleteAccount()">Excluir minha conta</button>
      </div>
    </div>

    @if (legal(); as k) { <app-legal-dialog [kind]="k" (closed)="legal.set(null)" /> }
  `,
})
export class AccountComponent {
  protected readonly auth = inject(AuthService);
  protected readonly family = inject(FamilyService);
  private readonly toast = inject(ToastService);
  protected readonly email = signal('');
  protected readonly confirm = signal('');
  protected readonly busy = signal(false);
  protected readonly legal = signal<'privacy' | 'terms' | null>(null);
  protected readonly val = inputValue;
  protected readonly expiry = (ms: number) => {
    const d = Math.ceil((ms - Date.now()) / 86400000);
    return d > 0 ? `expira em ${d} ${d === 1 ? 'dia' : 'dias'}` : 'expirado';
  };

  private async run(fn: () => Promise<unknown>, ok: string, fail = 'Não foi possível concluir.') {
    this.busy.set(true);
    try { await fn(); if (ok) this.toast.ok(ok); }
    catch (e) {
      const code = (e as { code?: string; message?: string });
      this.toast.error(code.code === 'auth/requires-recent-login' ? 'Por segurança, saia e entre de novo antes de excluir a conta.'
        : code.message === 'owner-has-members' ? 'Remova os outros membros antes de excluir sua conta.' : fail);
    } finally { this.busy.set(false); }
  }

  protected rename(e: Event) { void this.run(() => this.family.renameFamily(this.val(e)), 'Nome atualizado.'); }
  protected invite() {
    const e = this.email().trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(e)) { this.toast.error('E-mail inválido.'); return; }
    void this.run(async () => { await this.family.invite(e); this.email.set(''); this.share.set(e); }, 'Convite gerado. Agora escolha como enviar.');
  }
  protected readonly share = signal('');
  protected readonly canShare = typeof navigator !== 'undefined' && !!navigator.share;
  private msg(e: string) { return inviteMessage(this.family.name(), e, inviteLink(e)); }
  protected wa(e: string) { return whatsappUrl(this.msg(e)); }
  protected tg(e: string) { return telegramUrl(this.msg(e), inviteLink(e)); }
  protected mail(e: string) { return mailtoUrl(e, this.family.name(), this.msg(e)); }
  protected async copy(e: string) {
    try { await navigator.clipboard.writeText(this.msg(e)); this.toast.ok('Mensagem copiada. É só colar na conversa.'); }
    catch { this.toast.error('Não foi possível copiar. Use um dos botões de envio.'); }
  }
  protected async native(e: string) {
    try { await navigator.share({ title: 'Convite para o Nossi', text: this.msg(e) }); } catch { /* cancelado */ }
  }
  protected cancel(email: string) { void this.run(() => this.family.cancelInvite(email), 'Convite cancelado.'); }
  protected remove(uid: string, name: string) { if (window.confirm(`Remover ${name} da família?`)) void this.run(() => this.family.removeMember(uid), 'Membro removido.'); }
  protected leave() { if (window.confirm('Sair desta família? Você perderá o acesso aos dados dela.')) void this.run(() => this.family.leave(), ''); }
  protected exportData() {
    void this.run(async () => {
      const data = await this.family.exportData();
      downloadText(`rotina-familia-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(data, null, 2), 'application/json');
    }, 'Arquivo gerado.');
  }
  protected deleteFamily() { void this.run(() => this.family.deleteFamily(), ''); }
  protected deleteAccount() { void this.run(() => this.family.deleteAccount(), ''); }
}
