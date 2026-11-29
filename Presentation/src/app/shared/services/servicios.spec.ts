import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ApplicationRef, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { AsistenciaService } from './asistencia.service';
import { ClaseService } from './clase.service';
import { MembresiaService } from './membresia.service';
import { PagoService } from './pago.service';
import { ReporteService } from './reporte.service';
import { ReservaService } from './reserva.service';
import { RutinaService } from './rutina.service';
import { SocioService } from './socio.service';
import { UsuarioService } from './usuario.service';

const API = environment.apiUrl;

// Comprueba que cada servicio llama a la ruta, con el método y el cuerpo que espera Business.
describe('servicios contra el contrato de la API', () => {
  let backend: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  const esperar = (metodo: string, url: string, cuerpo?: unknown) => {
    const peticion = backend.expectOne((req) => req.method === metodo && req.url === url);
    if (cuerpo !== undefined) {
      expect(peticion.request.body).toEqual(cuerpo);
    }
    peticion.flush({ message: 'ok' });
  };

  const tick = async () => {
    TestBed.inject(ApplicationRef).tick();
    await new Promise((resolver) => setTimeout(resolver));
  };

  it('las lecturas reactivas extraen data y no piden nada sin id', async () => {
    const id = signal<number | null>(null);
    const actual = TestBed.runInInjectionContext(() =>
      TestBed.inject(SocioService).membresiaActual(id),
    );
    await tick();
    backend.expectNone(() => true);

    id.set(7);
    await tick();
    backend.expectOne(`${API}/socios/7/membresia-actual`).flush({ data: null });
    await tick();
    expect(actual.value()).toBeNull();
  });

  it('socios: alta, edición parcial, foto y eliminación', () => {
    const socios = TestBed.inject(SocioService);
    const nuevo = {
      cedula: '1-2345-6789',
      nombre_completo: 'Ana Rojas',
      fecha_nacimiento: '2000-01-01',
      username: 'arojas',
      password: 'Gimnasio2026',
    };
    socios.crear(nuevo).subscribe();
    esperar('POST', `${API}/socios`, nuevo);
    socios.actualizar(3, { telefono: '8888-1234' }).subscribe();
    esperar('PUT', `${API}/socios/3`, { telefono: '8888-1234' });
    socios.cambiarFoto(3, 'data:image/jpeg;base64,AAA').subscribe();
    esperar('PATCH', `${API}/socios/foto/3`, { foto: 'data:image/jpeg;base64,AAA' });
    socios.eliminar(3).subscribe();
    esperar('DELETE', `${API}/socios/3`);
  });

  it('membresías: crear con método de pago, renovar y cancelar', () => {
    const membresias = TestBed.inject(MembresiaService);
    membresias.crear({ socio_id: 3, plan_id: 2, metodo: 'Sinpe' }).subscribe();
    esperar('POST', `${API}/membresias`, { socio_id: 3, plan_id: 2, metodo: 'Sinpe' });
    membresias.renovar(9, 'Efectivo').subscribe();
    esperar('POST', `${API}/membresias/renovar/9`, { metodo: 'Efectivo' });
    membresias.cancelar(9).subscribe();
    esperar('PATCH', `${API}/membresias/cancel/9`);
  });

  it('reservas y check-in: el socio no envía su id y recepción envía la cédula', () => {
    TestBed.inject(ReservaService).crear({ clase_id: 4, fecha_clase: '2026-12-01' }).subscribe();
    esperar('POST', `${API}/reservas`, { clase_id: 4, fecha_clase: '2026-12-01' });
    TestBed.inject(ReservaService).cancelar(5).subscribe();
    esperar('PATCH', `${API}/reservas/cancel/5`);

    const asistencias = TestBed.inject(AsistenciaService);
    asistencias.checkin().subscribe();
    esperar('POST', `${API}/asistencias/checkin`, {});
    asistencias.checkin('1-2345-6789').subscribe();
    esperar('POST', `${API}/asistencias/checkin`, { cedula: '1-2345-6789' });
  });

  it('usuarios: el estado viaja como booleano JSON', () => {
    const usuarios = TestBed.inject(UsuarioService);
    usuarios.cambiarEstado(6, false).subscribe();
    esperar('PATCH', `${API}/usuarios/estado/6`, { activo: false });
    usuarios.restablecerPassword(6, 'NuevaClave2027').subscribe();
    esperar('PATCH', `${API}/usuarios/reset-password/6`, { password: 'NuevaClave2027' });
  });

  it('rutinas: finalizar usa PATCH /finalizar/{id}', () => {
    TestBed.inject(RutinaService).finalizar(2).subscribe();
    esperar('PATCH', `${API}/rutinas/finalizar/2`);
  });

  it('inscritos de una clase y reportes envían sus filtros como query', async () => {
    const clase = signal<number | null>(3);
    const fecha = signal<string | undefined>('2026-12-01');
    const ocupacion = signal({ desde: '2026-09-01', hasta: '2026-11-30', disciplina_id: 2 });
    TestBed.runInInjectionContext(() => {
      TestBed.inject(ClaseService).inscritos(clase, fecha);
      TestBed.inject(ReporteService).ocupacion(ocupacion);
    });
    await tick();

    const inscritos = backend.expectOne((req) => req.url === `${API}/clases/3/reservas`);
    expect(inscritos.request.params.get('fecha')).toBe('2026-12-01');
    inscritos.flush({ data: [] });

    const reporte = backend.expectOne((req) => req.url === `${API}/reportes/ocupacion`);
    expect(reporte.request.params.toString()).toBe(
      'desde=2026-09-01&hasta=2026-11-30&disciplina_id=2',
    );
    reporte.flush({ data: null });
  });

  it('pagos usa el listado paginado de /pagos/filter', async () => {
    TestBed.runInInjectionContext(() =>
      TestBed.inject(PagoService).listado(signal({ metodo: 'Tarjeta' as const })),
    );
    await tick();
    const peticion = backend.expectOne((req) => req.url === `${API}/pagos/filter/0/10`);
    expect(peticion.request.params.get('metodo')).toBe('Tarjeta');
    peticion.flush({ data: [], monto_total: 0, pagination: { offset: 0, limit: 10, total: 0 } });
  });
});
