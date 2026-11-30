import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { environment } from '../../../environments/environment';
import { sesionInterceptor } from '../helpers/interceptors/sesion.interceptor';
import { RespuestaLogin, UsuarioSesion } from '../models/auth.model';
import { Roles } from '../models/roles';
import { AuthService } from './auth.service';
import { TokenService } from './token.service';

const API = environment.apiUrl;
const socio: UsuarioSesion = {
  id: 6,
  username: 'cmora',
  rol_id: Roles.Socio,
  perfil_id: 3,
  nombre: 'Carlos Mora',
};

function crearToken(segundos: number, marca = ''): string {
  const exp = Math.floor(Date.now() / 1000) + segundos;
  return `cabecera.${btoa(JSON.stringify({ sub: socio.id, exp }))}.firma${marca}`;
}

function sesion(token: string, tkRef: string): RespuestaLogin {
  return { token, tkRef, expira_en: 3600, usuario: socio };
}

describe('AuthService', () => {
  let backend: HttpTestingController;
  let tokens: TokenService;
  let navegar: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([sesionInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    tokens = TestBed.inject(TokenService);
    backend = TestBed.inject(HttpTestingController);
    navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  });

  afterEach(() => {
    backend.verify();
    vi.useRealTimers();
  });

  it('el login guarda token, tkRef y usuario y calcula la ruta de inicio del rol', () => {
    const auth = TestBed.inject(AuthService);
    let recibido: UsuarioSesion | undefined;
    auth.login({ username: 'cmora', password: 'Gimnasio2026' }).subscribe((u) => (recibido = u));

    const token = crearToken(3600);
    backend.expectOne(`${API}/auth/login`).flush(sesion(token, 'R1'));

    expect(recibido).toEqual(socio);
    expect(tokens.token).toBe(token);
    expect(tokens.tkRef).toBe('R1');
    expect(auth.autenticado()).toBe(true);
    expect(auth.usuario()?.nombre).toBe('Carlos Mora');
    expect(auth.rutaInicio()).toBe('/socio/inicio');
  });

  it('un login rechazado no deja datos de sesión', () => {
    const auth = TestBed.inject(AuthService);
    let estado = 0;
    auth
      .login({ username: 'cmora', password: 'mala' })
      .subscribe({ error: (e) => (estado = e.status) });
    backend
      .expectOne(`${API}/auth/login`)
      .flush({ error: 'Credenciales inválidas.' }, { status: 401, statusText: 'Unauthorized' });

    expect(estado).toBe(401);
    expect(auth.autenticado()).toBe(false);
    expect(tokens.haySesion).toBe(false);
  });

  it('recargar la página conserva la sesión aunque el token ya haya vencido', () => {
    vi.useFakeTimers();
    tokens.guardar(sesion(crearToken(-30), 'R1'));

    const auth = TestBed.inject(AuthService);
    expect(auth.autenticado()).toBe(true);

    // Al estar vencido, se renueva en cuanto arranca en lugar de cerrar la sesión.
    vi.advanceTimersByTime(0);
    backend
      .expectOne(`${API}/auth/refresh-session/${socio.id}`)
      .flush(sesion(crearToken(3600, '-nuevo'), 'R2'));
    expect(tokens.tkRef).toBe('R2');
    expect(auth.autenticado()).toBe(true);
  });

  it('renueva la sesión 60 segundos antes de que venza el token', () => {
    vi.useFakeTimers();
    tokens.guardar(sesion(crearToken(120), 'R1'));
    TestBed.inject(AuthService);

    vi.advanceTimersByTime(59_000);
    backend.expectNone(`${API}/auth/refresh-session/${socio.id}`);

    vi.advanceTimersByTime(1_000);
    backend
      .expectOne(`${API}/auth/refresh-session/${socio.id}`)
      .flush(sesion(crearToken(3600, '-nuevo'), 'R2'));
    expect(tokens.tkRef).toBe('R2');
  });

  it('cerrar sesión revoca el tkRef en la API, borra los datos y va al login', () => {
    const token = crearToken(3600);
    tokens.guardar(sesion(token, 'R1'));
    const auth = TestBed.inject(AuthService);

    auth.cerrarSesion();
    const logout = backend.expectOne(`${API}/auth/logout`);
    expect(logout.request.method).toBe('DELETE');
    expect(logout.request.headers.get('Authorization')).toBe(`Bearer ${token}`);
    logout.flush({ message: 'Sesión cerrada correctamente.' });

    expect(tokens.haySesion).toBe(false);
    expect(auth.autenticado()).toBe(false);
    expect(navegar).toHaveBeenCalledWith(['/login']);
  });

  it('al cambiar la contraseña obliga a iniciar sesión de nuevo', () => {
    tokens.guardar(sesion(crearToken(3600), 'R1'));
    const auth = TestBed.inject(AuthService);

    auth.cambiarPassword({ actual: 'Gimnasio2026', nueva: 'NuevaClave2027' }).subscribe();
    backend.expectOne(`${API}/auth/password`).flush({ message: 'Contraseña actualizada.' });

    expect(tokens.haySesion).toBe(false);
    expect(navegar).toHaveBeenCalledWith(['/login'], { queryParams: { password: 1 } });
  });

  it('si otra pestaña cierra la sesión, esta también la cierra aunque el token se borre primero', () => {
    tokens.guardar(sesion(crearToken(3600), 'R1'));
    const auth = TestBed.inject(AuthService);
    const avisar = (key: string) => window.dispatchEvent(new StorageEvent('storage', { key }));

    // La otra pestaña borra las claves una por una, como TokenService.limpiar().
    localStorage.removeItem('gym_token');
    avisar('gym_token');
    localStorage.removeItem('gym_tkref');
    avisar('gym_tkref');
    localStorage.removeItem('gym_usuario');
    avisar('gym_usuario');

    expect(auth.autenticado()).toBe(false);
    expect(navegar).toHaveBeenCalledWith(['/login']);
  });
});
