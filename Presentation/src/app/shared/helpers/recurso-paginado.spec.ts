import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ApplicationRef, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Filtros, recursoPaginado } from './recurso-paginado';

const URL = '/api/socios';

describe('recursoPaginado', () => {
  let backend: HttpTestingController;

  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    backend.verify();
    vi.useRealTimers();
  });

  // Hace correr los efectos y los timers pendientes (debounce y httpResource).
  const avanzar = async (ms = 0) => {
    await vi.advanceTimersByTimeAsync(ms);
    TestBed.inject(ApplicationRef).tick();
    await vi.advanceTimersByTimeAsync(0);
  };

  const crear = (filtros = signal<Filtros>({ nombre: '' })) => ({
    filtros,
    lista: TestBed.runInInjectionContext(() => recursoPaginado(URL, filtros)),
  });

  const responder = (url: string, data: unknown[], total: number) =>
    backend.expectOne(url).flush({ data, pagination: { offset: 0, limit: 10, total } });

  it('pide la primera página sin enviar filtros vacíos', async () => {
    const { lista } = crear();
    await avanzar();
    responder(`${URL}/filter/0/10`, [{ id: 1 }], 1);
    await avanzar();
    expect(lista.filas()).toEqual([{ id: 1 }]);
    expect(lista.total()).toBe(1);
  });

  it('escribir en un filtro hace una sola petición 300 ms después de la última tecla', async () => {
    const { filtros } = crear();
    await avanzar();
    responder(`${URL}/filter/0/10`, [], 0);

    for (const texto of ['a', 'an', 'ana']) {
      filtros.set({ nombre: texto });
      await avanzar(100);
    }
    backend.expectNone((req) => req.url.startsWith(`${URL}/filter`));

    await avanzar(300);
    const peticion = backend.expectOne((req) => req.url === `${URL}/filter/0/10`);
    expect(peticion.request.params.get('nombre')).toBe('ana');
    peticion.flush({ data: [], pagination: { offset: 0, limit: 10, total: 0 } });
  });

  it('cambiar de página respeta el tamaño y un filtro nuevo vuelve a la primera página', async () => {
    const { lista, filtros } = crear();
    await avanzar();
    responder(`${URL}/filter/0/10`, [], 60);

    lista.cambiarPagina({ pageIndex: 2, pageSize: 25, previousPageIndex: 0, length: 60 });
    await avanzar();
    responder(`${URL}/filter/50/25`, [], 60);

    filtros.set({ nombre: 'ana' });
    await avanzar(300);
    backend
      .expectOne((req) => req.url === `${URL}/filter/0/25`)
      .flush({
        data: [],
        pagination: { offset: 0, limit: 25, total: 0 },
      });
  });
});
