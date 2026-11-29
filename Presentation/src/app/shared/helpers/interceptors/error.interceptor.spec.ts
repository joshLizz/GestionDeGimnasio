import { HttpClient, HttpContext, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { NotificacionService } from '../../services/notificacion.service';
import { SIN_AVISO, errorInterceptor } from './error.interceptor';

describe('errorInterceptor', () => {
  let http: HttpClient;
  let backend: HttpTestingController;
  const notificacion = { exito: vi.fn(), aviso: vi.fn(), error: vi.fn() };

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
        { provide: NotificacionService, useValue: notificacion },
      ],
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  const fallar = (status: number, cuerpo: object, sinAviso = false) => {
    const context = new HttpContext().set(SIN_AVISO, sinAviso);
    http.get('/api/x', { context }).subscribe({ error: () => undefined });
    backend.expectOne('/api/x').flush(cuerpo, { status, statusText: 'x' });
  };

  it('un 409 se muestra como aviso con el texto del backend', () => {
    fallar(409, { error: 'La clase no tiene cupo disponible.' });
    expect(notificacion.aviso).toHaveBeenCalledWith('La clase no tiene cupo disponible.');
  });

  it('quita el prefijo "Error:" de los mensajes de los procedimientos', () => {
    fallar(409, { error: 'Error: El socio ya registró su entrada hoy.' });
    expect(notificacion.aviso).toHaveBeenCalledWith('El socio ya registró su entrada hoy.');
  });

  it('404 y 422 los muestra la vista, no el snackbar', () => {
    fallar(404, { error: 'Socio no encontrado.' });
    fallar(422, { errors: { cedula: 'Formato inválido.' } });
    expect(notificacion.error).not.toHaveBeenCalled();
    expect(notificacion.aviso).not.toHaveBeenCalled();
  });

  it('con SIN_AVISO no muestra los 4xx pero sí los fallos de conexión', () => {
    fallar(409, { error: 'Conflicto.' }, true);
    expect(notificacion.aviso).not.toHaveBeenCalled();

    fallar(502, { error: 'El servicio de datos no está disponible.' }, true);
    expect(notificacion.error).toHaveBeenCalledWith('El servicio no responde, intente de nuevo.');
  });
});
