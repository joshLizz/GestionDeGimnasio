import { inject } from '@angular/core';
import { Routes } from '@angular/router';
import { authGuard } from './shared/helpers/guards/auth.guard';
import { Roles } from './shared/models/roles';
import { AuthService } from './shared/services/auth.service';

// Cada vista nueva se agrega como hija de su rol con loadComponent y data.menu.
// Los roles del padre protegen a todas sus hijas.
export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'home' },
  { path: 'home', redirectTo: () => inject(AuthService).rutaInicio() },
  {
    path: 'admin',
    canActivate: [authGuard],
    data: { roles: [Roles.Admin] },
    children: [],
  },
  {
    path: 'entrenador',
    canActivate: [authGuard],
    data: { roles: [Roles.Entrenador] },
    children: [],
  },
  {
    path: 'socio',
    canActivate: [authGuard],
    data: { roles: [Roles.Socio] },
    children: [],
  },
  {
    path: 'reportes',
    canActivate: [authGuard],
    data: { roles: [Roles.Admin, Roles.Entrenador] },
    children: [],
  },
];
