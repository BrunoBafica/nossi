import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AdminDataService } from '../../core/admin-data.service';
import { dtt } from './fmt';

@Component({
  imports: [RouterLink],
  template: `
    <div class="page-h"><div><h1>Auditoria</h1><div class="sub">Ações administrativas — registro imutável (últimas 300)</div></div></div>
    <div class="card"><div class="sc"><table>
      <thead><tr><th>Quando</th><th>Administrador</th><th>Ação</th><th>Alvo</th><th>Detalhe</th></tr></thead>
      <tbody>
        @for (a of svc.data()?.audit ?? []; track a.id) {
          <tr><td>{{ dtt(a.at) }}</td><td>{{ a.byEmail }}</td><td><b>{{ a.action }}</b></td>
            <td><a [routerLink]="['/admin/familias', a.target]">{{ a.target }}</a></td><td style="white-space:normal;text-align:left">{{ a.detail }}</td></tr>
        } @empty { <tr><td colspan="5" class="center-t muted">Nenhuma ação registrada.</td></tr> }
      </tbody>
    </table></div></div>
  `,
})
export class AdminAuditComponent {
  protected readonly svc = inject(AdminDataService);
  protected readonly dtt = dtt;
}
