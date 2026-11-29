import { HttpContext, HttpErrorResponse } from '@angular/common/http';
import {
  FieldTree,
  TreeValidationResult,
  ValidationError,
  isFieldTree,
} from '@angular/forms/signals';
import { ErroresCampo, ErroresPorIndice } from '../models/api.model';
import { SIN_AVISO, esErrorDeConexion, mensajeDeError } from './interceptors/error.interceptor';

// Los formularios muestran sus errores 4xx junto a los campos, así que no abren el snackbar para ellos.
export const sinAviso = () => new HttpContext().set(SIN_AVISO, true);

const hijo = (arbol: unknown, clave: string): FieldTree<unknown> | undefined => {
  if (!isFieldTree(arbol)) {
    return undefined;
  }
  const nodo = (arbol as unknown as Record<string, unknown>)[clave];
  return isFieldTree(nodo) ? nodo : undefined;
};

// Convierte la respuesta de error de la API en errores de Signal Forms para devolverlos desde
// submission.action: cada 422 queda junto a su campo (también los de rutinas por índice,
// { ejercicios: { "2": { series: "..." } } }) y el resto queda como error general del formulario.
// Signal Forms guarda estos errores hasta que el usuario cambia un valor y mientras tanto no deja
// reenviar. Por eso los fallos de conexión (0 y 5xx) y el 401 no se devuelven: el snackbar o el
// interceptor de sesión ya los atendieron y el usuario puede reintentar sin tocar nada.
export function erroresDelServidor(
  error: unknown,
  formulario: FieldTree<unknown>,
): TreeValidationResult {
  if (!(error instanceof HttpErrorResponse)) {
    return { kind: 'servidor', message: 'Ocurrió un error inesperado.' };
  }
  if (esErrorDeConexion(error.status) || error.status === 401) {
    return undefined;
  }

  const errores = error.error?.errors as ErroresCampo | undefined;
  if (error.status === 422 && errores) {
    const lista: ValidationError.WithOptionalFieldTree[] = [];
    for (const [campo, valor] of Object.entries(errores)) {
      const nodo = hijo(formulario, campo);
      if (typeof valor === 'string') {
        lista.push({ kind: 'servidor', message: valor, fieldTree: nodo });
        continue;
      }
      // Lista de textos sin índice, por ejemplo { ejercicios: ["La rutina debe incluir al menos un ejercicio."] }.
      if (Array.isArray(valor) && valor.every((mensaje) => typeof mensaje === 'string')) {
        valor.forEach((mensaje) =>
          lista.push({ kind: 'servidor', message: mensaje, fieldTree: nodo }),
        );
        continue;
      }
      // Errores por fila; Object.entries sirve igual para el objeto { "2": {...} } y para la lista [{...}].
      for (const [indice, porCampo] of Object.entries(valor as ErroresPorIndice)) {
        for (const [subcampo, mensaje] of Object.entries(porCampo as Record<string, string>)) {
          lista.push({
            kind: 'servidor',
            message: mensaje,
            fieldTree: hijo(hijo(nodo, indice), subcampo),
          });
        }
      }
    }
    return lista;
  }

  // 409 y 422 con { error } traen un texto pensado para el usuario; se muestra tal cual.
  return { kind: 'servidor', message: mensajeDeError(error) };
}

// Mensaje general (sin campo) para mostrarlo arriba del botón de guardar.
export function errorGeneral(formulario: FieldTree<unknown>): string | null {
  return (
    formulario()
      .errors()
      .find((error) => error.kind === 'servidor')?.message ?? null
  );
}
