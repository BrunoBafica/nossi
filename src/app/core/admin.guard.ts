import { inject } from '@angular/core';
import { CanMatchFn, Router } from '@angular/router';
import { AdminService } from './admin.service';

/** Só administradores com a senha temporária já trocada entram em /admin. */
export const adminGuard: CanMatchFn = () => inject(AdminService).ready() || inject(Router).createUrlTree(['/']);
