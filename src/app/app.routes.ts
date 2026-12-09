import { Routes } from '@angular/router';
import { adminGuard } from './core/admin.guard';

export const routes: Routes = [
  { path: '', pathMatch: 'full', loadComponent: () => import('./features/overview').then((m) => m.OverviewComponent) },
  { path: 'atividades', loadComponent: () => import('./features/activities').then((m) => m.ActivitiesComponent) },
  { path: 'conta', loadComponent: () => import('./features/account').then((m) => m.AccountComponent) },
  { path: 'novo', loadComponent: () => import('./features/new-kid').then((m) => m.NewKidComponent) },
  {
    path: 'filho/:id',
    loadComponent: () => import('./features/kid').then((m) => m.KidComponent),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'painel' },
      { path: 'painel', loadComponent: () => import('./features/kid-dashboard').then((m) => m.KidDashboardComponent) },
      { path: 'hoje', loadComponent: () => import('./features/kid-today').then((m) => m.KidTodayComponent) },
      { path: 'rotina', loadComponent: () => import('./features/kid-routine').then((m) => m.KidRoutineComponent) },
      { path: 'financeiro', loadComponent: () => import('./features/kid-finance').then((m) => m.KidFinanceComponent) },
      { path: 'mes', loadComponent: () => import('./features/kid-month').then((m) => m.KidMonthComponent) },
    ],
  },
  {
    path: 'admin',
    canMatch: [adminGuard],
    children: [
      { path: '', pathMatch: 'full', loadComponent: () => import('./features/admin/admin-overview').then((m) => m.AdminOverviewComponent) },
      { path: 'familias', loadComponent: () => import('./features/admin/admin-families').then((m) => m.AdminFamiliesComponent) },
      { path: 'familias/:id', loadComponent: () => import('./features/admin/admin-family').then((m) => m.AdminFamilyComponent) },
      { path: 'usuarios', loadComponent: () => import('./features/admin/admin-users').then((m) => m.AdminUsersComponent) },
      { path: 'convites', loadComponent: () => import('./features/admin/admin-invites').then((m) => m.AdminInvitesComponent) },
      { path: 'financeiro', loadComponent: () => import('./features/admin/admin-finance').then((m) => m.AdminFinanceComponent) },
      { path: 'auditoria', loadComponent: () => import('./features/admin/admin-audit').then((m) => m.AdminAuditComponent) },
      { path: 'seguranca', loadComponent: () => import('./features/admin/admin-security').then((m) => m.AdminSecurityComponent) },
      { path: '**', redirectTo: '' },
    ],
  },
  { path: 'acao', children: [] },
  { path: 'crianca', children: [] },
  { path: '**', redirectTo: '' },
];
