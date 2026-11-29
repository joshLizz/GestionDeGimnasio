import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Roles } from '../../models/roles';
import { AuthService } from '../../services/auth.service';

// Sin sesión va al login (y recuerda a dónde quería ir); con un rol no permitido va a /403.
export const authGuard: CanActivateFn = (route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (!auth.autenticado()) {
    return router.createUrlTree(['/login'], { queryParams: { volver: state.url } });
  }

  const permitidos = route.data['roles'] as Roles[] | undefined;
  const rol = auth.rol();
  if (permitidos && (rol === null || !permitidos.includes(rol))) {
    return router.createUrlTree(['/403']);
  }
  return true;
};

// Para /login: quien ya tiene sesión va directo a su inicio.
export const invitadoGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.autenticado() ? inject(Router).parseUrl(auth.rutaInicio()) : true;
};
