import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';
import { AuthService } from '../../services/auth.service';
import { TokenService } from '../../services/token.service';

const RUTAS_PUBLICAS = ['/auth/login', '/auth/refresh-session/'];
const SESION_INVALIDA = 'La sesión ya no es válida';

const esPublica = (url: string) => RUTAS_PUBLICAS.some((ruta) => url.includes(ruta));

const conToken = (req: HttpRequest<unknown>, token: string | null) =>
  token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

export const sesionInterceptor: HttpInterceptorFn = (req, next) => {
  if (esPublica(req.url)) {
    return next(req);
  }
  const tokens = inject(TokenService);
  const auth = inject(AuthService);
  const tokenEnviado = tokens.token;

  return next(conToken(req, tokenEnviado)).pipe(
    catchError((error: unknown) => {
      if (!(error instanceof HttpErrorResponse) || error.status !== 401 || !tokens.haySesion) {
        return throwError(() => error);
      }

      // Otra petición ya renovó la sesión mientras esta viajaba con el token anterior.
      const tokenActual = tokens.token;
      if (tokenActual && tokenActual !== tokenEnviado) {
        return next(conToken(req, tokenActual));
      }

      // El backend responde el mismo mensaje cuando el token quedó viejo por un refresco y cuando
      // la sesión se abrió en otro equipo; solo si el refresco falla se sabe que fue lo segundo.
      const otraSesion = String(error.error?.error ?? '').startsWith(SESION_INVALIDA);
      return auth.refrescar().pipe(
        catchError((errorRefresco: unknown) => {
          // Si el servidor no respondió, la sesión sigue siendo válida: solo se informa el error.
          if (errorRefresco instanceof HttpErrorResponse && errorRefresco.status !== 401) {
            return throwError(() => errorRefresco);
          }
          auth.expirarSesion(otraSesion ? 'otra-sesion' : 'expirada');
          return throwError(() => error);
        }),
        switchMap((tokenNuevo) => next(conToken(req, tokenNuevo))),
      );
    }),
  );
};
