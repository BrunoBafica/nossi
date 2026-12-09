import { Component, computed, effect, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { ActionHandlerComponent } from './features/action';
import { AdminService } from './core/admin.service';
import { AdminPasswordComponent } from './features/admin/admin-password';
import { AdminShellComponent } from './features/admin/admin-shell';
import { AuthService } from './core/auth.service';
import { DEMO } from './core/env';
import { FamilyService } from './core/family.service';
import { StoreService } from './core/store.service';
import { AuthComponent } from './features/auth';
import { MfaSetupComponent } from './features/mfa-setup';
import { OnboardingComponent } from './features/onboarding';
import { VerifyEmailComponent } from './features/verify-email';
import { ChildAppComponent } from './features/child-app';
import { AuthShellComponent } from './ui/auth-shell';
import { LogoComponent } from './ui/logo';
import { ToastsComponent } from './ui/toasts';
import { IconComponent } from './ui/icon';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, AuthComponent, VerifyEmailComponent, MfaSetupComponent, OnboardingComponent, IconComponent, AuthShellComponent, LogoComponent, ToastsComponent, AdminShellComponent, AdminPasswordComponent, ActionHandlerComponent, ChildAppComponent],
  template: `
    @if (childMode()) {
      <app-child-app />
    } @else if (actionMode()) {
      <app-auth-shell [step]="0"><app-action-handler /></app-auth-shell>
    } @else if (admin.ready()) {
      <app-admin-shell />
    } @else if (inShell()) {
      <div class="shell">
        <aside class="side" aria-label="Navegação principal">
          <div class="brand"><app-logo [size]="32" /><span class="wm">nossi</span></div>
          <a class="nav-a" routerLink="/" routerLinkActive="on" [routerLinkActiveOptions]="{ exact: true }"><app-icon name="home" /><span>Dashboard</span></a>
          <a class="nav-a" routerLink="/atividades" routerLinkActive="on"><app-icon name="list" /><span>Atividades</span></a>
          <div class="nav-h">Filhos</div>
          <div class="kidlinks">
            @for (k of store.state().kids; track k.id) {
              <a class="nav-a" [routerLink]="['/filho', k.id]" routerLinkActive="on">
                <span class="av sm" [style.background]="k.c">{{ k.n.charAt(0).toUpperCase() }}</span>{{ k.n }}
              </a>
            }
            <a class="nav-a" routerLink="/novo" routerLinkActive="on"><app-icon name="plus" /> Adicionar filho</a>
          </div>
          <div class="grow"></div>
          <a class="nav-a" routerLink="/conta" routerLinkActive="on"><app-icon name="user" /><span>Conta</span></a>
        </aside>
        <main class="main">
          @if (demo) {
            <div class="note">🧪 <span><b>Modo demonstração</b> — dados de exemplo, só neste navegador. Login, e-mail e 2FA são simulados.</span>
              <button class="btn sm" (click)="auth.logout()">Ver telas de login / 2FA</button></div>
          }
          <div class="kidstrip">
            @for (k of store.state().kids; track k.id) {
              <a class="pill" [routerLink]="['/filho', k.id]" routerLinkActive="on"><span class="av sm" [style.background]="k.c">{{ k.n.charAt(0).toUpperCase() }}</span>{{ k.n }}</a>
            }
            <a class="pill" routerLink="/novo" routerLinkActive="on"><app-icon name="plus" [size]="14" /> Filho</a>
          </div>
          @if (family.suspended()) { <div class="alert" role="alert"><b>Conta em somente leitura.</b> A administração do Nossi suspendeu esta família. Você ainda pode ver e exportar seus dados. Entre em contato com o suporte.</div> }
          @if (store.syncError()) { <div class="alert" role="alert">Erro ao sincronizar: {{ store.syncError() }}</div> }
          <router-outlet />
        </main>
      </div>
    } @else {
      <app-auth-shell [step]="step()">
        @if (demo) { <div class="note"><span>🧪 <b>Demonstração</b> — qualquer e-mail e senha (10+ caracteres, com letras e números) funcionam. Para ver o <b>painel admin</b>, entre com <b>admin&#64;nossi.demo</b>.</span></div> }
        @if ((auth.status() === 'mfa-setup' || auth.status() === 'ok') && !admin.checked()) {
          <p class="muted center-t">Carregando…</p>
        } @else if (admin.mustChange() && (auth.status() === 'mfa-setup' || auth.status() === 'ok')) {
          <app-admin-password />
        } @else {
          @switch (auth.status()) {
            @case ('out') { <app-auth /> }
            @case ('unverified') { <app-verify-email /> }
            @case ('mfa-setup') { <app-mfa-setup /> }
            @default {
              @if (auth.status() === 'ok' && admin.checked() && !admin.isAdmin() && family.status() === 'none') { <app-onboarding /> }
              @else { <p class="muted center-t">Carregando…</p> }
            }
          }
        }
      </app-auth-shell>
    }
    <app-toasts />
  `,
})
export class App {
  protected readonly demo = DEMO;
  protected readonly auth = inject(AuthService);
  protected readonly admin = inject(AdminService);
  private readonly router = inject(Router);
  protected readonly family = inject(FamilyService);
  protected readonly store = inject(StoreService);
  protected readonly step = computed(() => {
    if (this.admin.isAdmin()) return this.auth.status() === 'mfa-setup' ? 3 : 0;
    switch (this.auth.status()) {
      case 'unverified': return 2;
      case 'mfa-setup': return 3;
      case 'ok': return this.family.status() === 'none' ? 4 : 0;
      default: return 0;
    }
  });
  protected readonly inShell = computed(() => this.auth.status() === 'ok' && this.family.status() === 'ready' && !this.admin.isAdmin());

  private readonly url = signal(this.router.url);
  /** Links dos e-mails (confirmar e-mail, redefinir senha) abrem uma página própria, com a cara do app. */
  protected readonly actionMode = computed(() => this.url().startsWith('/acao'));
  /** Conta de filho logada, ou a página /crianca (login com código + PIN). */
  protected readonly childMode = computed(() => this.auth.isChild() || this.url().startsWith('/crianca') || location.pathname.startsWith('/crianca'));

  constructor() {
    this.router.events.subscribe((e) => { if (e instanceof NavigationEnd) this.url.set(e.urlAfterRedirects); });
    // Administrador liberado sempre cai no painel.
    effect(() => { if (this.admin.ready() && !this.actionMode() && !this.childMode() && !this.router.url.startsWith('/admin')) void this.router.navigateByUrl('/admin'); });
  }
}
