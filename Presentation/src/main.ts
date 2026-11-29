import { registerLocaleData } from '@angular/common';
import localeEsCR from '@angular/common/locales/es-CR';
import { bootstrapApplication } from '@angular/platform-browser';
import { App } from './app/app';
import { appConfig } from './app/app.config';

// Formato local para fechas, números y colones en los pipes de Angular.
registerLocaleData(localeEsCR);

bootstrapApplication(App, appConfig).catch((err) => console.error(err));
