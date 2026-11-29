import { inject } from '@angular/core';
import { Routes } from '@angular/router';
import { authGuard, invitadoGuard } from './shared/helpers/guards/auth.guard';
import { Roles } from './shared/models/roles';
import { AuthService } from './shared/services/auth.service';

// Cada vista nueva se agrega como hija de su rol con loadComponent y data.menu.
// Los roles del padre protegen a todas sus hijas.
export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'home' },
  { path: 'home', redirectTo: () => inject(AuthService).rutaInicio() },
  {
    path: 'login',
    title: 'Iniciar sesión · Gestión de Gimnasio',
    canActivate: [invitadoGuard],
    loadComponent: () => import('./components/login/login').then((m) => m.Login),
  },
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
  {
    path: '403',
    title: 'Sin permiso · Gestión de Gimnasio',
    loadComponent: () => import('./components/error403/error403').then((m) => m.Error403),
  },
  {
    path: '**',
    title: 'Página no encontrada · Gestión de Gimnasio',
    loadComponent: () => import('./components/error404/error404').then((m) => m.Error404),
  },
];
