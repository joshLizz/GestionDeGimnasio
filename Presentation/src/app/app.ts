import { BreakpointObserver, Breakpoints } from '@angular/cdk/layout';
import { Component, Injector, computed, effect, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDividerModule } from '@angular/material/divider';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { map } from 'rxjs';
import { routes } from './app.routes';
import { menuDelRol } from './shared/models/menu';
import { NOMBRE_ROL } from './shared/models/roles';
import { AuthService } from './shared/services/auth.service';

@Component({
  selector: 'app-root',
  imports: [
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

  protected readonly nombreRol = computed(() => {
    const rol = this.auth.rol();
    return rol ? NOMBRE_ROL[rol] : '';
  });

  protected readonly anio = new Date().getFullYear();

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
