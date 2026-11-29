import { HttpContextToken, HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { NotificacionService } from '../../services/notificacion.service';

// Para peticiones cuyo error muestra la propia vista (login, check-in, eliminar con 409...):
// this.http.post(url, datos, { context: new HttpContext().set(SIN_AVISO, true) })
export const SIN_AVISO = new HttpContextToken<boolean>(() => false);

export function mensajeDeError(error: HttpErrorResponse): string {
  const texto: string | null = typeof error.error?.error === 'string' ? error.error.error : null;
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
      return 'Revise los datos marcados en el formulario.';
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
        !req.context.get(SIN_AVISO) &&
        debeAvisar(error.status)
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
