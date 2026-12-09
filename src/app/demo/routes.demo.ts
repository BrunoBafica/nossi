import { Routes } from '@angular/router';
import { adminGuard } from '../core/admin.guard';
import { AdminAuditComponent } from '../features/admin/admin-audit';
import { AdminFamiliesComponent } from '../features/admin/admin-families';
import { AdminFamilyComponent } from '../features/admin/admin-family';
import { AdminFinanceComponent } from '../features/admin/admin-finance';
import { AdminInvitesComponent } from '../features/admin/admin-invites';
import { AdminOverviewComponent } from '../features/admin/admin-overview';
import { AdminSecurityComponent } from '../features/admin/admin-security';
import { AdminUsersComponent } from '../features/admin/admin-users';
import { AccountComponent } from '../features/account';
import { ActivitiesComponent } from '../features/activities';
import { KidComponent } from '../features/kid';
import { KidDashboardComponent } from '../features/kid-dashboard';
import { KidFinanceComponent } from '../features/kid-finance';
import { KidMonthComponent } from '../features/kid-month';
import { KidRoutineComponent } from '../features/kid-routine';
import { KidTodayComponent } from '../features/kid-today';
import { NewKidComponent } from '../features/new-kid';
import { OverviewComponent } from '../features/overview';

// Rotas sem lazy loading, para gerar um único arquivo JS na demonstração.
export const routes: Routes = [
  { path: '', pathMatch: 'full', component: OverviewComponent },
  { path: 'atividades', component: ActivitiesComponent },
  { path: 'conta', component: AccountComponent },
  { path: 'novo', component: NewKidComponent },
  {
    path: 'filho/:id',
    component: KidComponent,
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'painel' },
      { path: 'painel', component: KidDashboardComponent },
      { path: 'hoje', component: KidTodayComponent },
      { path: 'rotina', component: KidRoutineComponent },
      { path: 'mes', component: KidMonthComponent },
      { path: 'financeiro', component: KidFinanceComponent },
    ],
  },
  {
    path: 'admin',
    canMatch: [adminGuard],
    children: [
      { path: '', pathMatch: 'full', component: AdminOverviewComponent },
      { path: 'familias', component: AdminFamiliesComponent },
      { path: 'familias/:id', component: AdminFamilyComponent },
      { path: 'usuarios', component: AdminUsersComponent },
      { path: 'convites', component: AdminInvitesComponent },
      { path: 'financeiro', component: AdminFinanceComponent },
      { path: 'auditoria', component: AdminAuditComponent },
      { path: 'seguranca', component: AdminSecurityComponent },
      { path: '**', redirectTo: '' },
    ],
  },
  { path: 'acao', children: [] },
  { path: 'crianca', children: [] },
  { path: '**', redirectTo: '' },
];
