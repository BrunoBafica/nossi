import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AdminDataService } from '../../core/admin-data.service';
import { toCsv, userRows } from '../../core/admin-metrics';
import { downloadText } from '../../core/csv';
import { inputValue } from '../../core/date-utils';
import { IconComponent } from '../../ui/icon';

@Component({
  imports: [RouterLink, IconComponent],
  template: `
    <div class="page-h"><div><h1>Usuários</h1><div class="sub">{{ filtered().length }} de {{ all().length }} vínculos (e-mail verificado e 2FA são exigidos no login)</div></div>
      <button class="btn sm" (click)="exportCsv()"><app-icon name="download" [size]="16" /> Exportar CSV</button></div>
    <div class="card">
      <div class="row" style="margin-top:0"><input type="text" placeholder="Buscar por nome, e-mail ou família" [value]="q()" (input)="q.set(val($event))" aria-label="Buscar"></div>
      <div class="sc"><table>
        <thead><tr><th>Nome</th><th>E-mail</th><th>Família</th><th>Papel</th></tr></thead>
        <tbody>
          @for (u of filtered(); track u.uid) {
            <tr><td>{{ u.n }}</td><td>{{ u.e }}</td><td><a [routerLink]="['/admin/familias', u.hid]">{{ u.family }}</a></td>
              <td>@if (u.owner) { <span class="badge">Dono</span> } @else { Membro } @if (u.status === 'suspended') { <span class="badge neg">Família suspensa</span> }</td></tr>
          } @empty { <tr><td colspan="4" class="center-t muted">Nenhum usuário encontrado.</td></tr> }
        </tbody>
      </table></div>
      <p class="muted sm">Dados de login (último acesso, 2FA) ficam no Firebase Authentication. Para desativar uma conta, use o console (docs/GUIA-DE-CONFIGURACAO.md, seção Admin).</p>
    </div>
  `,
})
export class AdminUsersComponent {
  private readonly svc = inject(AdminDataService);
  protected readonly q = signal('');
  protected readonly val = inputValue;
  protected readonly all = computed(() => { const d = this.svc.data(); return d ? userRows(d) : []; });
  protected readonly filtered = computed(() => {
    const q = this.q().trim().toLowerCase();
    return this.all().filter((u) => !q || [u.n, u.e, u.family].some((x) => x.toLowerCase().includes(q)));
  });
  protected exportCsv() {
    downloadText('nossi-usuarios.csv', toCsv(['Nome', 'E-mail', 'Família', 'Papel'], this.filtered().map((u) => [u.n, u.e, u.family, u.owner ? 'Dono' : 'Membro'])));
  }
}
