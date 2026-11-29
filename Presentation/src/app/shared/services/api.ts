import { HttpContext, HttpParams, httpResource } from '@angular/common/http';
import { Resource, computed } from '@angular/core';
import { environment } from '../../../environments/environment';
import { RespuestaData } from '../models/api.model';

export const API = environment.apiUrl;

type Params = Record<string, string | number | boolean>;

// Quita parámetros vacíos (undefined, null o '').
export function parametros(valores: object = {}): Params {
  const params: Params = {};
  for (const [clave, valor] of Object.entries(valores) as [string, unknown][]) {
    if (
      typeof valor === 'number' ||
      typeof valor === 'boolean' ||
      (typeof valor === 'string' && valor !== '')
    ) {
      params[clave] = valor;
    }
  }
  return params;
}

// Lectura reactiva de una respuesta { data }: se vuelve a pedir cuando cambian las signals que lee
// url() o params(). Si url() devuelve undefined (por ejemplo, aún no hay id) no se hace la petición.
// Debe crearse en el constructor o en un campo del componente.
export function recursoData<T>(url: () => string | undefined, params?: () => object) {
  return httpResource<T>(
    () => {
      const destino = url();
      return destino ? { url: destino, params: parametros(params?.()) } : undefined;
    },
    { parse: (cuerpo) => (cuerpo as RespuestaData<T>).data },
  );
}

export interface OpcionesEscritura {
  // sinAviso() de errores-formulario cuando la vista muestra los errores 4xx.
  context?: HttpContext;
}

export const conParametros = (valores: object) =>
  new HttpParams({ fromObject: parametros(valores) });

// value() de un recurso lanza un error si la petición falló; esto devuelve undefined en ese caso,
// para usarlo en plantillas con @if (datos(); as d).
export function valorDe<T>(recurso: Resource<T>) {
  return computed(() => (recurso.hasValue() ? recurso.value() : undefined));
}

// Igual que valorDe, pero para listas: devuelve [] mientras carga o si falló.
export function listaDe<T>(recurso: Resource<T[] | undefined>) {
  return computed(() => (recurso.hasValue() ? (recurso.value() ?? []) : []));
}
