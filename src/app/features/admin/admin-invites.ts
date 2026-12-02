import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AdminDataService } from '../../core/admin-data.service';
import { dt } from './fmt';

@Component({
  imports: [RouterLink],
  template: `
    <div class="page-h"><div><h1>Convites</h1><div class="sub">{{ pending() }} pendentes · {{ list().length - pending() }} expirados</div></div></div>
    <div class="card"><div class="sc"><table>
      <thead><tr><th>E-mail convidado</th><th>Família</th><th>Enviado</th><th>Expira</th><th>Situação</th></tr></thead>
      <tbody>
        @for (i of list(); track i.email) {
          <tr><td>{{ i.email }}</td><td><a [routerLink]="['/admin/familias', i.hid]">{{ i.familyName }}</a></td><td>{{ dt(i.createdAt) }}</td><td>{{ dt(i.expiresAt) }}</td>
            <td><span class="badge" [class.neg]="i.expiresAt <= now()">{{ i.expiresAt > now() ? 'Pendente' : 'Expirado' }}</span></td></tr>
        } @empty { <tr><td colspan="5" class="center-t muted">Nenhum convite.</td></tr> }
      </tbody>
    </table></div></div>
  `,
})
export class AdminInvitesComponent {
  private readonly svc = inject(AdminDataService);
  protected readonly now = this.svc.now;
  protected readonly dt = dt;
  protected readonly list = computed(() => [...(this.svc.data()?.invites ?? [])].sort((a, b) => b.createdAt - a.createdAt));
  protected readonly pending = computed(() => this.list().filter((i) => i.expiresAt > this.svc.now()).length);
}
