import { Component, inject, signal } from '@angular/core';
import { AuthService } from '../core/auth.service';
import { FamilyService } from '../core/family.service';
import { StoreService } from '../core/store.service';
import { FieldComponent } from '../ui/field';
import { IconComponent } from '../ui/icon';
import { LegalDialogComponent } from '../ui/legal-dialog';

@Component({
  selector: 'app-onboarding',
  imports: [FieldComponent, IconComponent, LegalDialogComponent],
  template: `
    <div class="card">
      <div class="auth-ic"><app-icon name="users" [size]="26" /></div>
      <h1>Quase lá, {{ first() }}!</h1>
      <p class="muted" style="margin:4px 0 12px">Falta só configurar a sua família.</p>

      @if (family.pendingInvite(); as inv) {
        <div class="note" style="flex-direction:column;align-items:stretch">
          <div><b>Você foi convidado(a)</b> para a família “{{ inv.familyName }}”.</div>
          <button class="btn primary block" [disabled]="busy() || !accepted()" (click)="join()">
            @if (busy()) { <span class="spin"></span> } Entrar nessa família
          </button>
        </div>
        <p class="muted sm center-t">ou crie uma família nova:</p>
      }

      <app-field label="Nome da família" icon="users" placeholder="Ex.: Família Silva" [(value)]="name" />
      <details class="legacy">
        <summary>Tenho dados do app antigo</summary>
        <app-field label="Código antigo" icon="lock" placeholder="O código da família que você usava" [(value)]="legacy" />
      </details>
      <label class="checkline">
        <input type="checkbox" [checked]="accepted()" (change)="accepted.set(!accepted())">
        <span>Sou responsável legal pelos filhos que cadastrar e aceito os <button type="button" class="link" (click)="legal.set('terms')">Termos de Uso</button>
          e a <button type="button" class="link" (click)="legal.set('privacy')">Política de Privacidade</button>.</span>
      </label>
      @if (error()) { <div class="alert" role="alert">{{ error() }}</div> }
      <button class="btn primary block" style="margin-top:12px" [disabled]="busy() || !accepted()" (click)="create()">
        @if (busy()) { <span class="spin"></span> } Criar minha família
      </button>
      <div class="row" style="justify-content:center"><button class="btn sm" (click)="auth.logout()">Sair</button></div>
    </div>
    @if (legal(); as k) { <app-legal-dialog [kind]="k" (closed)="legal.set(null)" /> }
  `,
})
export class OnboardingComponent {
  protected readonly family = inject(FamilyService);
  protected readonly auth = inject(AuthService);
  private readonly store = inject(StoreService);
  protected readonly name = signal('');
  protected readonly legacy = signal('');
  protected readonly error = signal('');
  protected readonly busy = signal(false);
  protected readonly accepted = signal(false);
  protected readonly legal = signal<'privacy' | 'terms' | null>(null);
  protected readonly first = () => (this.auth.user()?.displayName ?? '').split(' ')[0] || 'bem-vindo(a)';

  protected async create() {
    if (!this.name().trim()) { this.error.set('Dê um nome para a família.'); return; }
    this.busy.set(true); this.error.set('');
    try {
      await this.family.create(this.name());
      if (this.legacy().trim()) {
        await new Promise((r) => setTimeout(r)); // deixa o store conectar à nova família
        await this.store.importLegacy(this.legacy()).catch(() => this.error.set('Família criada, mas o código antigo não foi encontrado.'));
      }
    } catch { this.error.set('Não foi possível criar a família.'); }
    finally { this.busy.set(false); }
  }

  protected async join() {
    this.busy.set(true);
    try { await this.family.join(); } catch { this.error.set('Não foi possível entrar na família.'); }
    finally { this.busy.set(false); }
  }
}
