import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { routes } from './app.routes';
import { Roles } from './shared/models/roles';
import { TokenService } from './shared/services/token.service';

describe('rutas de la app', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting()],
    });
  });

  const iniciarComoAdmin = () => {
    const exp = Math.floor(Date.now() / 1000) + 3600;
    TestBed.inject(TokenService).guardar({
      token: `cabecera.${btoa(JSON.stringify({ sub: 1, exp }))}.firma`,
      tkRef: 'R1',
      expira_en: 3600,
      usuario: { id: 1, username: 'admin', rol_id: Roles.Admin, perfil_id: 1, nombre: 'Admin' },
    });
  };

  it('la raíz y /home llevan al inicio del rol', async () => {
    iniciarComoAdmin();
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/');
    expect(router.url).toBe('/admin/dashboard');
    await router.navigateByUrl('/home');
    expect(router.url).toBe('/admin/dashboard');
  });

  it('sin sesión la raíz lleva al login', async () => {
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/');
    expect(router.url).toBe('/login');
  });
});
