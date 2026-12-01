import { Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AdminDataService } from '../../core/admin-data.service';
import { FamilyRow, HEALTH_LABEL, Health, toCsv } from '../../core/admin-metrics';
import { BrlPipe } from '../../core/brl.pipe';
import { downloadText } from '../../core/csv';
import { inputValue } from '../../core/date-utils';
import { IconComponent } from '../../ui/icon';
import { ago, dt } from './fmt';

type SortKey = 'name' | 'members' | 'kids' | 'lastActivity' | 'logs30' | 'createdAt' | 'paid';
const PAGE = 25;

@Component({
  imports: [RouterLink, BrlPipe, IconComponent],
  template: `
    <div class="page-h"><div><h1>Famílias</h1><div class="sub">{{ filtered().length }} de {{ svc.rows().length }}</div></div>
      <button class="btn sm" (click)="exportCsv()"><app-icon name="download" [size]="16" /> Exportar CSV</button></div>
    <div class="card">
      <div class="row" style="margin-top:0">
        <input type="text" placeholder="Buscar por família, dono ou e-mail" [value]="q()" (input)="q.set(val($event)); page.set(0)" aria-label="Buscar">
        <select [value]="filtro()" (change)="saudeSel.set(val($event)); page.set(0)" aria-label="Situação">
          <option value="">Todas as situações</option>
          @for (h of healths; track h.k) { <option [value]="h.k">{{ h.l }}</option> }
          <option value="suspended">Suspensas</option>
        </select>
      </div>
      <div class="sc"><table>
        <thead><tr>
          <th><button class="th" (click)="sort('name')">Família</button></th><th>Dono</th><th>Situação</th>
          <th><button class="th" (click)="sort('members')">Membros</button></th><th><button class="th" (click)="sort('kids')">Filhos</button></th>
          <th><button class="th" (click)="sort('logs30')">Registros 30d</button></th><th><button class="th" (click)="sort('lastActivity')">Últ. atividade</button></th>
          <th><button class="th" (click)="sort('paid')">Pago</button></th><th><button class="th" (click)="sort('createdAt')">Criada</button></th>
        </tr></thead>
        <tbody>
          @for (r of pageRows(); track r.id) {
            <tr>
              <td><a [routerLink]="['/admin/familias', r.id]"><b>{{ r.name }}</b></a></td>
              <td>{{ r.ownerName }}<div class="muted sm">{{ r.ownerEmail }}</div></td>
              <td>@if (r.status === 'suspended') { <span class="badge neg">Suspensa</span> } @else { <span class="badge" [class.pos]="r.health === 'active'">{{ label(r.health) }}</span> }</td>
              <td>{{ r.members }}</td><td>{{ r.kids }}</td><td>{{ r.logs30 }}</td><td>{{ ago(r.lastActivity) }}</td><td>{{ r.paid | brl }}</td><td>{{ dt(r.createdAt) }}</td>
            </tr>
          } @empty { <tr><td colspan="9" class="center-t muted">Nenhuma família encontrada.</td></tr> }
        </tbody>
      </table></div>
      @if (pages() > 1) {
        <div class="row" style="justify-content:center">
          <button class="btn sm" [disabled]="page() === 0" (click)="page.set(page() - 1)">Anterior</button>
          <span class="muted sm">Página {{ page() + 1 }} de {{ pages() }}</span>
          <button class="btn sm" [disabled]="page() + 1 >= pages()" (click)="page.set(page() + 1)">Próxima</button>
        </div>
      }
    </div>
  `,
})
export class AdminFamiliesComponent {
  protected readonly svc = inject(AdminDataService);
  /** Filtro vindo da URL (?saude=). */
  readonly saude = input<string>('');
  protected readonly q = signal('');
  protected readonly saudeSel = signal<string | null>(null);
  protected readonly filtro = computed(() => this.saudeSel() ?? this.saude() ?? '');
  protected readonly page = signal(0);
  private readonly key = signal<SortKey>('createdAt');
  private readonly dir = signal<1 | -1>(-1);
  protected readonly val = inputValue;
  protected readonly dt = dt;
  protected readonly ago = (t: number | null) => ago(t, this.svc.now());
  protected readonly healths = (Object.keys(HEALTH_LABEL) as Health[]).map((k) => ({ k, l: HEALTH_LABEL[k] }));
  protected readonly label = (h: Health) => HEALTH_LABEL[h];

  protected readonly filtered = computed<FamilyRow[]>(() => {
    const q = this.q().trim().toLowerCase(), s = this.filtro(), k = this.key(), d = this.dir();
    const list = this.svc.rows().filter((r) =>
      (!q || [r.name, r.ownerName, r.ownerEmail].some((x) => x.toLowerCase().includes(q))) &&
      (!s || (s === 'suspended' ? r.status === 'suspended' : r.health === s)));
    return list.sort((a, b) => {
      const x = a[k] ?? 0, y = b[k] ?? 0;
      return (typeof x === 'string' ? x.localeCompare(y as string) : (x as number) - (y as number)) * d;
    });
  });
  protected readonly pages = computed(() => Math.max(1, Math.ceil(this.filtered().length / PAGE)));
  protected readonly pageRows = computed(() => this.filtered().slice(this.page() * PAGE, (this.page() + 1) * PAGE));

  protected sort(k: SortKey) {
    if (this.key() === k) this.dir.set(this.dir() === 1 ? -1 : 1); else { this.key.set(k); this.dir.set(k === 'name' ? 1 : -1); }
  }
  protected exportCsv() {
    downloadText('nossi-familias.csv', toCsv(
      ['Família', 'Dono', 'E-mail', 'Situação', 'Membros', 'Filhos', 'Registros 30d', 'Última atividade', 'Pago (R$)', 'Criada em'],
      this.filtered().map((r) => [r.name, r.ownerName, r.ownerEmail, r.status === 'suspended' ? 'Suspensa' : HEALTH_LABEL[r.health], r.members, r.kids, r.logs30,
        r.lastActivity ? new Date(r.lastActivity).toISOString().slice(0, 10) : '', (r.paid / 100).toFixed(2).replace('.', ','), new Date(r.createdAt).toISOString().slice(0, 10)])));
  }
}
