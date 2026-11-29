import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { environment } from '../../../../environments/environment';
import { RespuestaLogin, UsuarioSesion } from '../../models/auth.model';
import { Roles } from '../../models/roles';
import { TokenService } from '../../services/token.service';
import { sesionInterceptor } from './sesion.interceptor';

const API = environment.apiUrl;
const usuario: UsuarioSesion = {
  id: 5,
  username: 'admin',
  rol_id: Roles.Admin,
  perfil_id: 1,
  nombre: 'Admin',
};

function crearToken(segundos: number, marca = ''): string {
  const exp = Math.floor(Date.now() / 1000) + segundos;
  return `cabecera.${btoa(JSON.stringify({ sub: usuario.id, exp }))}.firma${marca}`;
}

function sesion(token: string, tkRef: string): RespuestaLogin {
  return { token, tkRef, expira_en: 3600, usuario };
}

describe('sesionInterceptor', () => {
  let http: HttpClient;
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
    tokens.guardar(sesion(crearToken(3600), 'R1'));
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
    navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  });

  afterEach(() => backend.verify());

  const responder401 = (url: string, mensaje = 'Token inválido o ausente.') =>
    backend.expectOne(url).flush({ error: mensaje }, { status: 401, statusText: 'Unauthorized' });

  const peticionDeRefresco = () => backend.expectOne(`${API}/auth/refresh-session/${usuario.id}`);

  it('agrega el token a las peticiones protegidas', () => {
    http.get(`${API}/socios`).subscribe();
    const peticion = backend.expectOne(`${API}/socios`);
    expect(peticion.request.headers.get('Authorization')).toBe(`Bearer ${tokens.token}`);
    peticion.flush({ data: [] });
  });

  it('no agrega el token al login', () => {
    http.post(`${API}/auth/login`, {}).subscribe();
    const peticion = backend.expectOne(`${API}/auth/login`);
    expect(peticion.request.headers.has('Authorization')).toBe(false);
    peticion.flush({});
  });

  it('con 3 peticiones que reciben 401 hace un solo refresco y las repite con el token nuevo', () => {
    const urls = ['socios', 'clases', 'planes'].map((ruta) => `${API}/${ruta}`);
    const completadas: string[] = [];
    urls.forEach((url) => http.get(url).subscribe(() => completadas.push(url)));

    urls.forEach((url) => responder401(url));

    const refresco = peticionDeRefresco();
    expect(refresco.request.method).toBe('POST');
    expect(refresco.request.body).toEqual({ tkRef: 'R1' });
    expect(refresco.request.headers.has('Authorization')).toBe(false);

    const tokenNuevo = crearToken(3600, '-nuevo');
    refresco.flush(sesion(tokenNuevo, 'R2'));

    urls.forEach((url) => {
      const reintento = backend.expectOne(url);
      expect(reintento.request.headers.get('Authorization')).toBe(`Bearer ${tokenNuevo}`);
      reintento.flush({ data: [] });
    });
    expect(completadas).toEqual(urls);
    expect(tokens.tkRef).toBe('R2');
  });

  it('si otra petición ya renovó la sesión, repite con el token actual sin refrescar', () => {
    http.get(`${API}/socios`).subscribe();
    const tokenNuevo = crearToken(3600, '-nuevo');
    tokens.guardar(sesion(tokenNuevo, 'R2'));

    responder401(`${API}/socios`, 'La sesión ya no es válida. Inicie sesión de nuevo.');

    const reintento = backend.expectOne(`${API}/socios`);
    expect(reintento.request.headers.get('Authorization')).toBe(`Bearer ${tokenNuevo}`);
    reintento.flush({ data: [] });
  });

  it('si el refresco es rechazado tras "sesión ya no es válida", avisa que se abrió en otro equipo', () => {
    http.get(`${API}/socios`).subscribe({ error: () => undefined });
    responder401(`${API}/socios`, 'La sesión ya no es válida. Inicie sesión de nuevo.');
    peticionDeRefresco().flush(
      { error: 'Token de refresco inválido.' },
      { status: 401, statusText: 'Unauthorized' },
    );

    expect(tokens.haySesion).toBe(false);
    expect(navegar).toHaveBeenCalledWith(['/login'], { queryParams: { 'otra-sesion': 1 } });
  });

  it('si el refresco es rechazado tras un token vencido, lleva a /login?expirada=1', () => {
    http.get(`${API}/socios`).subscribe({ error: () => undefined });
    responder401(`${API}/socios`);
    peticionDeRefresco().flush(
      { error: 'Token de refresco inválido.' },
      { status: 401, statusText: 'Unauthorized' },
    );

    expect(tokens.haySesion).toBe(false);
    expect(navegar).toHaveBeenCalledWith(['/login'], { queryParams: { expirada: 1 } });
  });

  it('si el servidor no responde durante el refresco, la sesión se mantiene', () => {
    let estado = 0;
    http.get(`${API}/socios`).subscribe({ error: (error) => (estado = error.status) });
    responder401(`${API}/socios`);
    peticionDeRefresco().flush(
      { error: 'El servicio de datos no está disponible.' },
      { status: 502, statusText: 'Bad Gateway' },
    );

    expect(estado).toBe(502);
    expect(tokens.haySesion).toBe(true);
    expect(navegar).not.toHaveBeenCalled();
  });
});
