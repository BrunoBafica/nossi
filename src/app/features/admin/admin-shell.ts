import { Component, OnInit, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AdminDataService } from '../../core/admin-data.service';
import { AuthService } from '../../core/auth.service';
import { DEMO } from '../../core/env';
import { IconComponent } from '../../ui/icon';
import { LogoComponent } from '../../ui/logo';
import { dtt } from './fmt';

@Component({
  selector: 'app-admin-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, IconComponent, LogoComponent],
  template: `
    <div class="shell admin">
      <aside class="side" aria-label="Navegação do administrador">
        <div class="brand"><app-logo [size]="32" /><span class="wm">nossi</span><span class="admin-tag">ADMIN</span></div>
        <a class="nav-a" routerLink="/admin" routerLinkActive="on" [routerLinkActiveOptions]="{ exact: true }"><app-icon name="home" /><span>Visão geral</span></a>
        <a class="nav-a" routerLink="/admin/familias" routerLinkActive="on"><app-icon name="users" /><span>Famílias</span></a>
        <a class="nav-a" routerLink="/admin/usuarios" routerLinkActive="on"><app-icon name="user" /><span>Usuários</span></a>
        <a class="nav-a" routerLink="/admin/convites" routerLinkActive="on"><app-icon name="mail" /><span>Convites</span></a>
        <a class="nav-a" routerLink="/admin/financeiro" routerLinkActive="on"><app-icon name="trend" /><span>Financeiro</span></a>
        <a class="nav-a" routerLink="/admin/auditoria" routerLinkActive="on"><app-icon name="list" /><span>Auditoria</span></a>
        <div class="grow"></div>
        <a class="nav-a" routerLink="/admin/seguranca" routerLinkActive="on"><app-icon name="shield" /><span>Segurança</span></a>
        <button class="nav-a navbtn" (click)="auth.logout()"><app-icon name="logout" /><span>Sair</span></button>
      </aside>
      <main class="main">
        @if (demo) { <div class="note">🧪 <span><b>Modo demonstração</b> — dados fictícios gerados no navegador.</span><button class="btn sm" (click)="auth.logout()">Sair</button></div> }
        <div class="admin-bar">
          <span class="muted sm">Atualizado em {{ updated() }}</span>
          <button class="btn sm" [disabled]="data.loading()" (click)="data.load()">
            @if (data.loading()) { <span class="spin"></span> } Atualizar dados
          </button>
        </div>
        @if (data.error()) { <div class="alert" role="alert">{{ data.error() }}</div> }
        @if (!data.data() && data.loading()) { <p class="muted center-t">Carregando dados do sistema…</p> }
        <router-outlet />
      </main>
    </div>
  `,
})
export class AdminShellComponent implements OnInit {
  protected readonly demo = DEMO;
  protected readonly auth = inject(AuthService);
  protected readonly data = inject(AdminDataService);
  protected readonly updated = computed(() => dtt(this.data.data()?.loadedAt ?? null));
  ngOnInit() { if (!this.data.data()) void this.data.load(); }
}
