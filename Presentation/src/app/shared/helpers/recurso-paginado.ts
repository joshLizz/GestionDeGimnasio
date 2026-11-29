import { httpResource } from '@angular/common/http';
import { Signal, computed, effect, linkedSignal, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { PageEvent } from '@angular/material/paginator';
import { debounceTime, distinctUntilChanged } from 'rxjs';
import { RespuestaPaginada } from '../models/api.model';

// Cualquier objeto de filtros (FiltroSocios, FiltroPagos...); los valores vacíos no se envían.
export type Filtros = object;

export const TAMANOS_PAGINA = [10, 25, 50, 100];

interface Pagina {
  offset: number;
  limit: number;
}

// Quita filtros vacíos para no enviar ?cedula=&nombre= a la API.
function limpiar(filtros: Filtros): Record<string, string | number | boolean> {
  const params: Record<string, string | number | boolean> = {};
  for (const [clave, valor] of Object.entries(filtros) as [string, unknown][]) {
    const limpio = typeof valor === 'string' ? valor.trim() : valor;
    if (
      typeof limpio === 'number' ||
      typeof limpio === 'boolean' ||
      (typeof limpio === 'string' && limpio !== '')
    ) {
      params[clave] = limpio;
    }
  }
  return params;
}

const mismosFiltros = (a: Filtros, b: Filtros) => JSON.stringify(a) === JSON.stringify(b);

// Listado paginado en el servidor con GET {url}/filter/{offset}/{limit}?filtros.
// Debe crearse en el constructor o en un campo del componente (contexto de inyección).
export function recursoPaginado<T, R extends RespuestaPaginada<T> = RespuestaPaginada<T>>(
  url: string,
  filtros: Signal<Filtros> = signal({}),
  tamano = 10,
) {
  // Espera 300 ms sin cambios antes de consultar: escribir en un filtro no dispara una petición por tecla.
  const filtrosAplicados = toSignal(
    toObservable(filtros).pipe(debounceTime(300), distinctUntilChanged(mismosFiltros)),
    { initialValue: filtros() },
  );

  // Al cambiar un filtro se vuelve a la primera página, conservando el tamaño elegido.
  const pagina = linkedSignal<Filtros, Pagina>({
    source: filtrosAplicados,
    computation: (_, anterior) => ({ offset: 0, limit: anterior?.value.limit ?? tamano }),
  });

  const recurso = httpResource<R>(() => ({
    url: `${url}/filter/${pagina().offset}/${pagina().limit}`,
    params: limpiar(filtrosAplicados()),
  }));

  // Mientras carga la página siguiente se siguen mostrando las filas anteriores, sin parpadeo.
  const respuesta = linkedSignal<R | undefined, R | undefined>({
    source: () => (recurso.hasValue() ? recurso.value() : undefined),
    computation: (actual, anterior) => actual ?? anterior?.value,
  });

  const filas = computed(() => respuesta()?.data ?? []);
  const total = computed(() => respuesta()?.pagination.total ?? 0);

  // Si se borró el último registro de la última página, se retrocede a la última página con datos.
  effect(() => {
    const { offset, limit } = pagina();
    if (recurso.hasValue() && filas().length === 0 && total() > 0 && offset >= total()) {
      pagina.set({ offset: Math.floor((total() - 1) / limit) * limit, limit });
    }
  });

  return {
    filas,
    total,
    respuesta: respuesta.asReadonly(),
    pagina: pagina.asReadonly(),
    cargando: recurso.isLoading,
    conError: computed(() => recurso.status() === 'error'),
    cambiarPagina: (evento: PageEvent) =>
      pagina.set({ offset: evento.pageIndex * evento.pageSize, limit: evento.pageSize }),
    recargar: () => recurso.reload(),
  };
}

export type RecursoPaginado<T = unknown> = ReturnType<typeof recursoPaginado<T>>;
