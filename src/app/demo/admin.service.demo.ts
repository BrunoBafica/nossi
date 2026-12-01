import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { AuthService } from '../core/auth.service';

/** Demonstração: quem entra com um e-mail "admin@..." vira administrador (com a troca de senha obrigatória simulada). */
@Injectable({ providedIn: 'root' })
export class AdminService {
  private readonly auth = inject(AuthService);
  private readonly changed = signal(false);
  readonly checked = computed(() => this.auth.status() === 'ok' || this.auth.status() === 'mfa-setup');
  readonly isAdmin = computed(() => this.checked() && (this.auth.user()?.email ?? '').toLowerCase().startsWith('admin@'));
  readonly mustChange = computed(() => this.isAdmin() && !this.changed());
  readonly ready = computed(() => this.isAdmin() && !this.mustChange());

  constructor() { effect(() => { if (this.auth.status() === 'out') this.changed.set(false); }); }

  async changeTemporaryPassword(_current: string, _next: string) { this.changed.set(true); }
}
