import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, effect, inject, signal } from '@angular/core';
import { FieldTree, FormField, FormRoot, TreeValidationResult, form } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { firstValueFrom } from 'rxjs';
import { erroresDelServidor, sinAviso } from '../../../shared/helpers/errores-formulario';
import { fotoComoDataUrl } from '../../../shared/helpers/imagen';
import {
  esErrorDeConexion,
  mensajeDeError,
} from '../../../shared/helpers/interceptors/error.interceptor';
import { reglaTelefono } from '../../../shared/helpers/validadores';
import { valorDe } from '../../../shared/services/api';
import { AuthService } from '../../../shared/services/auth.service';
import { NotificacionService } from '../../../shared/services/notificacion.service';
import { SocioService } from '../../../shared/services/socio.service';
import { CambiarPassword } from '../../shared/cambiar-password/cambiar-password';

@Component({
  selector: 'app-mi-perfil-socio',
  imports: [
    DatePipe,
    FormRoot,
    FormField,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatProgressBarModule,
  ],
  templateUrl: './mi-perfil.html',
})
export class MiPerfilSocio {
  private readonly socios = inject(SocioService);
  private readonly dialogo = inject(MatDialog);
  private readonly notificacion = inject(NotificacionService);
  private readonly auth = inject(AuthService);
  private readonly socioId = signal(this.auth.usuario()?.perfil_id ?? null);

  protected readonly recurso = this.socios.detalle(this.socioId);
  protected readonly socio = valorDe(this.recurso);
  protected readonly username = computed(() => this.auth.usuario()?.username ?? '');
  protected readonly subiendoFoto = signal(false);

  private readonly modelo = signal({ telefono: '' });
  protected readonly formulario = form(this.modelo, (campo) => reglaTelefono(campo.telefono), {
    submission: { action: (campos) => this.guardarTelefono(campos) },
  });
  protected readonly sinCambios = computed(
    () => this.modelo().telefono.trim() === (this.socio()?.telefono ?? ''),
  );

  constructor() {
    effect(() => {
      const telefono = this.socio()?.telefono ?? '';
      this.modelo.set({ telefono });
    });
  }

  private async guardarTelefono(
    campos: FieldTree<{ telefono: string }>,
  ): Promise<TreeValidationResult> {
    const telefono = this.modelo().telefono.trim() || null;
    try {
      const respuesta = await firstValueFrom(
        this.socios.actualizar(this.socioId()!, { telefono }, { context: sinAviso() }),
      );
      this.notificacion.exito(respuesta.message);
      this.recurso.reload();
      return undefined;
    } catch (error) {
      return erroresDelServidor(error, campos);
    }
  }

  protected async cambiarFoto(evento: Event): Promise<void> {
    const entrada = evento.target as HTMLInputElement;
    const archivo = entrada.files?.[0];
    entrada.value = '';
    if (!archivo) {
      return;
    }
    this.subiendoFoto.set(true);
    try {
      const foto = await fotoComoDataUrl(archivo);
      const respuesta = await firstValueFrom(
        this.socios.cambiarFoto(this.socioId()!, foto, { context: sinAviso() }),
      );
      this.notificacion.exito(respuesta.message);
      this.recurso.reload();
    } catch (error) {
      if (error instanceof HttpErrorResponse) {
        if (!esErrorDeConexion(error.status)) {
          this.notificacion.error(error.error?.errors?.foto ?? mensajeDeError(error));
        }
      } else {
        this.notificacion.error(
          error instanceof Error ? error.message : 'No se pudo leer la imagen.',
        );
      }
    } finally {
      this.subiendoFoto.set(false);
    }
  }

  protected cambiarPassword(): void {
    this.dialogo.open(CambiarPassword, { width: 'min(460px, 95vw)' });
  }
}
