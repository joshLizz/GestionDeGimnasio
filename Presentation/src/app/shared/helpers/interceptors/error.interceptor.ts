import { HttpContextToken, HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { NotificacionService } from '../../services/notificacion.service';

// Para peticiones cuyos errores 4xx muestra la propia vista (login, formularios, check-in...):
// this.http.post(url, datos, { context: new HttpContext().set(SIN_AVISO, true) })
// Los fallos de conexión (0 y 5xx) se avisan siempre: la vista no puede hacer nada con ellos.
export const SIN_AVISO = new HttpContextToken<boolean>(() => false);

export const esErrorDeConexion = (status: number) => status === 0 || status >= 500;

export function mensajeDeError(error: HttpErrorResponse): string {
  // Los procedimientos almacenados responden 'Error: ...'; el prefijo no aporta nada al usuario.
  const texto: string | null =
    typeof error.error?.error === 'string' ? error.error.error.replace(/^Error:\s*/, '') : null;
  switch (error.status) {
    case 0:
      return 'No hay conexión con el servidor. Revise su red e intente de nuevo.';
    case 400:
      return 'La solicitud no es válida.';
    case 401:
      return texto ?? 'Debe iniciar sesión.';
    case 403:
      return 'No tiene permiso para realizar esta acción.';
    case 404:
      return texto ?? 'El registro solicitado no existe.';
    case 409:
      return texto ?? 'La operación no se puede realizar con los datos actuales.';
    case 422:
      return texto ?? 'Revise los datos marcados en el formulario.';
    case 502:
    case 503:
    case 504:
      return 'El servicio no responde, intente de nuevo.';
    default:
      return error.status >= 500
        ? 'Error del servidor.'
        : (texto ?? 'Ocurrió un error inesperado.');
  }
}

// 401 lo maneja el interceptor de sesión; 404 y 422 los muestra cada vista junto a sus datos o campos.
const debeAvisar = (status: number) =>
  status === 0 || status === 400 || status === 403 || status === 409 || status >= 500;

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const notificacion = inject(NotificacionService);
  return next(req).pipe(
    catchError((error: unknown) => {
      if (
        error instanceof HttpErrorResponse &&
        debeAvisar(error.status) &&
        (esErrorDeConexion(error.status) || !req.context.get(SIN_AVISO))
      ) {
        if (error.status === 400) {
          console.error('Solicitud rechazada por la API', req.method, req.url, error.error);
        }
        if (error.status === 409) {
          notificacion.aviso(mensajeDeError(error));
        } else {
          notificacion.error(mensajeDeError(error));
        }
      }
      return throwError(() => error);
    }),
  );
};
