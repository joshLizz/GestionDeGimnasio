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
    title: 'Iniciar sesión · Iron Ground Gym',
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
        title: 'Dashboard · Iron Ground Gym',
        data: { menu: { etiqueta: 'Dashboard', icono: 'dashboard' } },
        loadComponent: () =>
          import('./components/admin/dashboard/dashboard').then((m) => m.Dashboard),
      },
      {
        path: 'recepcion',
        title: 'Recepción · Iron Ground Gym',
        data: { menu: { etiqueta: 'Recepción', icono: 'how_to_reg' } },
        loadComponent: () =>
          import('./components/admin/recepcion/recepcion').then((m) => m.Recepcion),
      },
      {
        path: 'socios',
        title: 'Socios · Iron Ground Gym',
        data: { menu: { etiqueta: 'Socios', icono: 'groups' } },
        loadComponent: () => import('./components/admin/socios/socios').then((m) => m.Socios),
      },
      {
        path: 'socios/:id',
        title: 'Detalle del socio · Iron Ground Gym',
        loadComponent: () =>
          import('./components/admin/socio-detalle/socio-detalle').then((m) => m.SocioDetalle),
      },
      {
        path: 'membresias',
        title: 'Membresías · Iron Ground Gym',
        data: { menu: { etiqueta: 'Membresías', icono: 'card_membership' } },
        loadComponent: () =>
          import('./components/admin/membresias/membresias').then((m) => m.Membresias),
      },
      {
        path: 'pagos',
        title: 'Pagos · Iron Ground Gym',
        data: { menu: { etiqueta: 'Pagos', icono: 'payments' } },
        loadComponent: () => import('./components/admin/pagos/pagos').then((m) => m.Pagos),
      },
      {
        path: 'planes',
        title: 'Planes · Iron Ground Gym',
        data: { menu: { etiqueta: 'Planes', icono: 'sell' } },
        loadComponent: () => import('./components/admin/planes/planes').then((m) => m.Planes),
      },
      {
        path: 'clases',
        title: 'Clases · Iron Ground Gym',
        data: { menu: { etiqueta: 'Clases', icono: 'calendar_month' } },
        loadComponent: () => import('./components/admin/clases/clases').then((m) => m.Clases),
      },
      {
        path: 'rutinas',
        title: 'Rutinas · Iron Ground Gym',
        data: { menu: { etiqueta: 'Rutinas', icono: 'fitness_center' } },
        loadComponent: () =>
          import('./components/entrenador/rutinas/rutinas').then((m) => m.Rutinas),
      },
      {
        path: 'reservas',
        title: 'Reservas · Iron Ground Gym',
        data: { menu: { etiqueta: 'Reservas', icono: 'event_available' } },
        loadComponent: () => import('./components/admin/reservas/reservas').then((m) => m.Reservas),
      },
      {
        path: 'entrenadores',
        title: 'Entrenadores · Iron Ground Gym',
        data: { menu: { etiqueta: 'Entrenadores', icono: 'sports' } },
        loadComponent: () =>
          import('./components/admin/entrenadores/entrenadores').then((m) => m.Entrenadores),
      },
      {
        path: 'usuarios',
        title: 'Usuarios · Iron Ground Gym',
        data: { menu: { etiqueta: 'Usuarios', icono: 'manage_accounts' } },
        loadComponent: () => import('./components/admin/usuarios/usuarios').then((m) => m.Usuarios),
      },
    ],
  },
  {
    path: 'entrenador',
    canActivate: [authGuard],
    data: { roles: [Roles.Entrenador] },
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'clases' },
      {
        path: 'clases',
        title: 'Mis clases · Iron Ground Gym',
        data: { menu: { etiqueta: 'Mis clases', icono: 'calendar_month' } },
        loadComponent: () =>
          import('./components/entrenador/mis-clases/mis-clases').then((m) => m.MisClases),
      },
      {
        path: 'rutinas',
        title: 'Mis rutinas · Iron Ground Gym',
        data: { menu: { etiqueta: 'Rutinas', icono: 'fitness_center' } },
        loadComponent: () =>
          import('./components/entrenador/rutinas/rutinas').then((m) => m.Rutinas),
      },
      {
        path: 'socios',
        title: 'Socios · Iron Ground Gym',
        data: { menu: { etiqueta: 'Socios', icono: 'groups' } },
        loadComponent: () =>
          import('./components/entrenador/buscar-socios/buscar-socios').then((m) => m.BuscarSocios),
      },
      {
        path: 'perfil',
        title: 'Mi perfil · Iron Ground Gym',
        data: { menu: { etiqueta: 'Mi perfil', icono: 'badge' } },
        loadComponent: () =>
          import('./components/entrenador/mi-perfil/mi-perfil').then((m) => m.MiPerfil),
      },
    ],
  },
  {
    path: 'socio',
    canActivate: [authGuard],
    data: { roles: [Roles.Socio] },
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'inicio' },
      {
        path: 'inicio',
        title: 'Inicio · Iron Ground Gym',
        data: { menu: { etiqueta: 'Inicio', icono: 'home', barra: 'Inicio' } },
        loadComponent: () => import('./components/socio/inicio/inicio').then((m) => m.Inicio),
      },
      {
        path: 'checkin',
        title: 'Registrar entrada · Iron Ground Gym',
        data: { menu: { etiqueta: 'Registrar entrada', icono: 'how_to_reg', barra: 'Entrada' } },
        loadComponent: () => import('./components/socio/checkin/checkin').then((m) => m.Checkin),
      },
      {
        path: 'horario',
        title: 'Horario · Iron Ground Gym',
        data: { menu: { etiqueta: 'Horario', icono: 'calendar_month', barra: 'Horario' } },
        loadComponent: () => import('./components/socio/horario/horario').then((m) => m.Horario),
      },
      {
        path: 'reservas',
        title: 'Mis reservas · Iron Ground Gym',
        data: { menu: { etiqueta: 'Mis reservas', icono: 'event_available' } },
        loadComponent: () =>
          import('./components/socio/mis-reservas/mis-reservas').then((m) => m.MisReservas),
      },
      {
        path: 'rutina',
        title: 'Mi rutina · Iron Ground Gym',
        data: { menu: { etiqueta: 'Mi rutina', icono: 'fitness_center', barra: 'Rutina' } },
        loadComponent: () =>
          import('./components/socio/mi-rutina/mi-rutina').then((m) => m.MiRutina),
      },
      {
        path: 'historial',
        title: 'Historial · Iron Ground Gym',
        data: { menu: { etiqueta: 'Historial', icono: 'history' } },
        loadComponent: () =>
          import('./components/socio/historial/historial').then((m) => m.Historial),
      },
      {
        path: 'perfil',
        title: 'Mi perfil · Iron Ground Gym',
        data: { menu: { etiqueta: 'Mi perfil', icono: 'person', barra: 'Perfil' } },
        loadComponent: () =>
          import('./components/socio/mi-perfil/mi-perfil').then((m) => m.MiPerfilSocio),
      },
    ],
  },
  {
    path: 'reportes',
    canActivate: [authGuard],
    data: { roles: [Roles.Admin, Roles.Entrenador] },
    children: [
      {
        path: '',
        title: 'Reportes · Iron Ground Gym',
        data: { menu: { etiqueta: 'Reportes', icono: 'bar_chart' } },
        loadComponent: () => import('./components/admin/reportes/reportes').then((m) => m.Reportes),
      },
    ],
  },
  {
    path: '403',
    title: 'Sin permiso · Iron Ground Gym',
    loadComponent: () => import('./components/error403/error403').then((m) => m.Error403),
  },
  {
    path: '**',
    title: 'Página no encontrada · Iron Ground Gym',
    loadComponent: () => import('./components/error404/error404').then((m) => m.Error404),
  },
];
