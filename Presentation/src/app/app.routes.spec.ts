import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { routes } from './app.routes';
import { menuDelRol } from './shared/models/menu';
import { Roles } from './shared/models/roles';
import { TokenService } from './shared/services/token.service';

describe('rutas de la app', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting()],
    });
  });

  const iniciarComo = (rol: Roles) => {
    const exp = Math.floor(Date.now() / 1000) + 3600;
    TestBed.inject(TokenService).guardar({
      token: `cabecera.${btoa(JSON.stringify({ sub: 1, exp }))}.firma`,
      tkRef: 'R1',
      expira_en: 3600,
      usuario: { id: 1, username: 'usuario', rol_id: rol, perfil_id: 1, nombre: 'Usuario' },
    });
  };
  const iniciarComoAdmin = () => iniciarComo(Roles.Admin);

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

  it('el entrenador entra a sus clases y no puede abrir el admin', async () => {
    iniciarComo(Roles.Entrenador);
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/');
    expect(router.url).toBe('/entrenador/clases');
    await router.navigateByUrl('/admin/socios');
    expect(router.url).toBe('/403');
  });

  it('el menú del entrenador solo tiene sus vistas y los reportes', () => {
    expect(menuDelRol(routes, Roles.Entrenador).map((o) => o.ruta)).toEqual([
      '/entrenador/clases',
      '/entrenador/rutinas',
      '/entrenador/socios',
      '/entrenador/perfil',
      '/reportes',
    ]);
  });

  it('el socio entra a su inicio y su menú no incluye reportes', async () => {
    iniciarComo(Roles.Socio);
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/');
    expect(router.url).toBe('/socio/inicio');
    expect(menuDelRol(routes, Roles.Socio).map((o) => o.ruta)).toEqual([
      '/socio/inicio',
      '/socio/checkin',
      '/socio/horario',
      '/socio/reservas',
      '/socio/rutina',
      '/socio/historial',
      '/socio/perfil',
    ]);
  });
});
