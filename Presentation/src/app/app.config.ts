import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { ApplicationConfig, LOCALE_ID, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { routes } from './app.routes';
import { errorInterceptor } from './shared/helpers/interceptors/error.interceptor';
import { sesionInterceptor } from './shared/helpers/interceptors/sesion.interceptor';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // withComponentInputBinding entrega los parámetros de ruta (:id) como input() del componente.
    provideRouter(routes, withComponentInputBinding()),
    provideHttpClient(withInterceptors([sesionInterceptor, errorInterceptor])),
    { provide: LOCALE_ID, useValue: 'es-CR' },
  ],
};
