import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.gestiondegimnasio.app',
  appName: 'Gestión de Gimnasio',
  webDir: 'dist/Presentation/browser',
  server: {
    // La API local corre por HTTP: la WebView debe servirse en http://localhost
    // (origen permitido por el CORS del backend) y aceptar tráfico sin cifrar.
    androidScheme: 'http',
    cleartext: true,
  },
};

export default config;
