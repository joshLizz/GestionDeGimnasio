import { BreakpointObserver, Breakpoints } from '@angular/cdk/layout';
import { DatePipe } from '@angular/common';
import { Component, Injector, computed, effect, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDividerModule } from '@angular/material/divider';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, interval, map } from 'rxjs';
import { routes } from './app.routes';
import { menuDelRol } from './shared/models/menu';
import { NOMBRE_ROL } from './shared/models/roles';
import { AuthService } from './shared/services/auth.service';

@Component({
  selector: 'app-root',
  imports: [
    DatePipe,
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    MatToolbarModule,
    MatSidenavModule,
    MatIconModule,
    MatButtonModule,
    MatMenuModule,
    MatDividerModule,
  ],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  protected readonly auth = inject(AuthService);
  private readonly injector = inject(Injector);

  // Menos de 960 px: el menú lateral se superpone (over) y se cierra al elegir una opción.
  protected readonly esMovil = toSignal(
    inject(BreakpointObserver)
      .observe([Breakpoints.XSmall, Breakpoints.Small])
      .pipe(map((estado) => estado.matches)),
    { initialValue: false },
  );

  protected readonly menu = computed(() => {
    const rol = this.auth.rol();
    return rol ? menuDelRol(routes, rol) : [];
  });

  // En el teléfono las vistas principales del rol van en una barra inferior, como en cualquier app móvil.
  protected readonly barraInferior = computed(() =>
    this.esMovil() ? this.menu().filter((opcion) => opcion.barra) : [],
  );

  // En el teléfono el encabezado no tiene espacio para la marca: muestra el nombre de la vista abierta.
  private readonly router = inject(Router);
  private readonly url = toSignal(
    this.router.events.pipe(
      filter((evento) => evento instanceof NavigationEnd),
      map((evento) => evento.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );
  protected readonly tituloVista = computed(
    () => this.menu().find((opcion) => this.url().startsWith(opcion.ruta))?.etiqueta ?? '',
  );

  protected readonly nombreRol = computed(() => {
    const rol = this.auth.rol();
    return rol ? NOMBRE_ROL[rol] : '';
  });

  protected readonly anio = new Date().getFullYear();

  // Reloj del encabezado: muestra minutos, así que basta con refrescarlo cada 30 segundos.
  protected readonly ahora = toSignal(interval(30_000).pipe(map(() => new Date())), {
    initialValue: new Date(),
  });

  constructor() {
    // Si la sesión termina con un formulario abierto (vencida, otro dispositivo, contraseña cambiada),
    // el diálogo no debe quedar encima del login.
    // Solo al pasar de sesión activa a terminada, para no cargar MatDialog en el login.
    let habiaSesion = this.auth.autenticado();
    effect(() => {
      const hay = this.auth.autenticado();
      if (habiaSesion && !hay) {
        void this.dialogos().then((dialogo) => dialogo.closeAll());
      }
      habiaSesion = hay;
    });
  }

  protected cerrarSesion(): void {
    this.auth.cerrarSesion();
  }

  // El componente del diálogo se descarga solo cuando se usa.
  protected async cambiarPassword(): Promise<void> {
    const [dialogo, { CambiarPassword }] = await Promise.all([
      this.dialogos(),
      import('./components/shared/cambiar-password/cambiar-password'),
    ]);
    dialogo.open(CambiarPassword, { width: 'min(460px, 95vw)' });
  }

  // MatDialog se carga aparte para no sumarlo al arranque de la app.
  private async dialogos() {
    const { MatDialog } = await import('@angular/material/dialog');
    return this.injector.get(MatDialog);
  }
}
