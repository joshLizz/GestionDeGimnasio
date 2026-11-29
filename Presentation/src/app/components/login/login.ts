import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, input, signal } from '@angular/core';
import { FormField, FormRoot, TreeValidationResult, form, required } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { esErrorDeConexion } from '../../shared/helpers/interceptors/error.interceptor';
import { Credenciales } from '../../shared/models/auth.model';
import { AuthService } from '../../shared/services/auth.service';

function mensajeDeLogin(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 401) {
      return 'Usuario o contraseña incorrectos, o la cuenta está inactiva.';
    }
    if (error.status === 422) {
      return 'Ingrese el usuario y la contraseña.';
    }
  }
  return 'No se pudo iniciar sesión. Intente de nuevo.';
}

@Component({
  selector: 'app-login',
  imports: [
    FormRoot,
    FormField,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
  ],
  templateUrl: './login.html',
  styleUrl: './login.css',
})
export class Login {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  // Parámetros de la URL: ?volver=/ruta, ?expirada=1, ?otra-sesion=1, ?password=1
  readonly volver = input<string>();
  readonly expirada = input<string>();
  readonly otraSesion = input<string>(undefined, { alias: 'otra-sesion' });
  readonly passwordCambiada = input<string>(undefined, { alias: 'password' });

  protected readonly verPassword = signal(false);

  protected readonly aviso = computed(() => {
    if (this.otraSesion()) {
      return 'Su sesión se cerró porque se inició en otro dispositivo o la cuenta fue desactivada.';
    }
    if (this.passwordCambiada()) {
      return 'La contraseña se cambió. Inicie sesión con la nueva contraseña.';
    }
    if (this.expirada()) {
      return 'Su sesión expiró. Inicie sesión de nuevo.';
    }
    return null;
  });

  private readonly credenciales = signal<Credenciales>({ username: '', password: '' });

  protected readonly formulario = form(
    this.credenciales,
    (campo) => {
      required(campo.username, { message: 'Ingrese su usuario.' });
      required(campo.password, { message: 'Ingrese su contraseña.' });
    },
    { submission: { action: () => this.ingresar() } },
  );

  // El error del servidor se devuelve como error del formulario: Signal Forms lo guarda y lo muestra.
  protected readonly errorServidor = computed(
    () =>
      this.formulario()
        .errors()
        .find((error) => error.kind === 'servidor')?.message ?? null,
  );

  private async ingresar(): Promise<TreeValidationResult> {
    try {
      await firstValueFrom(this.auth.login(this.credenciales()));
    } catch (error) {
      // Sin conexión o servidor caído: lo avisa el snackbar y se puede reintentar sin editar los campos.
      if (error instanceof HttpErrorResponse && esErrorDeConexion(error.status)) {
        return undefined;
      }
      return { kind: 'servidor', message: mensajeDeLogin(error) };
    }
    void this.router.navigateByUrl(this.destino());
    return undefined;
  }

  // Solo rutas internas de la app, para que ?volver= no pueda llevar a otro sitio.
  private destino(): string {
    const volver = this.volver();
    const interna = !!volver && volver.startsWith('/') && !volver.startsWith('//');
    return interna && !volver.startsWith('/login') ? volver : this.auth.rutaInicio();
  }
}
