import { inject } from '@angular/core';
import { Routes } from '@angular/router';
import { authGuard, invitadoGuard } from './shared/helpers/guards/auth.guard';
import { Roles } from './shared/models/roles';
import { AuthService } from './shared/services/auth.service';

const inicioDelRol = () => inject(AuthService).rutaInicio();

// Cada vista nueva se agrega como hija de su rol con loadComponent y data.menu.
// Los roles del padre protegen a todas sus hijas.
export const routes: Routes = [
  // El router no encadena una redirección hacia otra que también redirige, por eso las dos usan la función.
  { path: '', pathMatch: 'full', redirectTo: inicioDelRol },
  { path: 'home', redirectTo: inicioDelRol },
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
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        title: 'Dashboard · Gestión de Gimnasio',
        data: { menu: { etiqueta: 'Dashboard', icono: 'dashboard' } },
        loadComponent: () =>
          import('./components/admin/dashboard/dashboard').then((m) => m.Dashboard),
      },
      {
        path: 'socios',
        title: 'Socios · Gestión de Gimnasio',
        data: { menu: { etiqueta: 'Socios', icono: 'groups' } },
        loadComponent: () => import('./components/admin/socios/socios').then((m) => m.Socios),
      },
      {
        path: 'socios/:id',
        title: 'Detalle del socio · Gestión de Gimnasio',
        loadComponent: () =>
          import('./components/admin/socio-detalle/socio-detalle').then((m) => m.SocioDetalle),
      },
      {
        path: 'membresias',
        title: 'Membresías · Gestión de Gimnasio',
        data: { menu: { etiqueta: 'Membresías', icono: 'card_membership' } },
        loadComponent: () =>
          import('./components/admin/membresias/membresias').then((m) => m.Membresias),
      },
      {
        path: 'pagos',
        title: 'Pagos · Gestión de Gimnasio',
        data: { menu: { etiqueta: 'Pagos', icono: 'payments' } },
        loadComponent: () => import('./components/admin/pagos/pagos').then((m) => m.Pagos),
      },
    ],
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
