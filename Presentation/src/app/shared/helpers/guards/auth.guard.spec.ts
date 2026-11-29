import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, Routes, provideRouter } from '@angular/router';
import { Roles } from '../../models/roles';
import { TokenService } from '../../services/token.service';
import { authGuard, invitadoGuard } from './auth.guard';

@Component({ template: '' })
class Vacia {}

const rutas: Routes = [
  { path: 'login', canActivate: [invitadoGuard], component: Vacia },
  { path: '403', component: Vacia },
  {
    path: 'admin',
    canActivate: [authGuard],
    data: { roles: [Roles.Admin] },
    children: [{ path: 'socios', component: Vacia }],
  },
  {
    path: 'socio',
    canActivate: [authGuard],
    data: { roles: [Roles.Socio] },
    children: [{ path: 'inicio', component: Vacia }],
  },
  {
    path: 'reportes',
    canActivate: [authGuard],
    data: { roles: [Roles.Admin, Roles.Entrenador] },
    children: [{ path: '', component: Vacia }],
  },
];

function iniciarComo(rol: Roles): void {
  const exp = Math.floor(Date.now() / 1000) + 3600;
  TestBed.inject(TokenService).guardar({
    token: `cabecera.${btoa(JSON.stringify({ sub: 1, exp }))}.firma`,
    tkRef: 'R1',
    expira_en: 3600,
    usuario: { id: 1, username: 'prueba', rol_id: rol, perfil_id: 1, nombre: 'Usuario Prueba' },
  });
}

describe('authGuard', () => {
  let router: Router;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideRouter(rutas), provideHttpClient(), provideHttpClientTesting()],
    });
  });

  const navegar = async (url: string) => {
    router = TestBed.inject(Router);
    await router.navigateByUrl(url);
    return router.url;
  };

  it('sin sesión lleva al login y recuerda la ruta pedida', async () => {
    expect(await navegar('/admin/socios')).toBe('/login?volver=%2Fadmin%2Fsocios');
  });

  it('un socio que entra a /admin termina en /403', async () => {
    iniciarComo(Roles.Socio);
    expect(await navegar('/admin/socios')).toBe('/403');
  });

  it('un admin entra a /admin', async () => {
    iniciarComo(Roles.Admin);
    expect(await navegar('/admin/socios')).toBe('/admin/socios');
  });

  it('el entrenador entra a reportes pero no a la sección del socio', async () => {
    iniciarComo(Roles.Entrenador);
    expect(await navegar('/reportes')).toBe('/reportes');
    expect(await navegar('/socio/inicio')).toBe('/403');
  });

  it('quien ya tiene sesión no vuelve a ver el login', async () => {
    iniciarComo(Roles.Socio);
    expect(await navegar('/login')).toBe('/socio/inicio');
  });
});
