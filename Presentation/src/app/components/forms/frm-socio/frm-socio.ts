import { Component, computed, inject, signal } from '@angular/core';
import { FieldTree, FormField, FormRoot, TreeValidationResult, form } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { firstValueFrom } from 'rxjs';
import {
  errorGeneral,
  erroresDelServidor,
  sinAviso,
} from '../../../shared/helpers/errores-formulario';
import {
  reglaCedula,
  reglaFechaNacimiento,
  reglaNombreCompleto,
  reglaPassword,
  reglaTelefono,
  reglaUsername,
} from '../../../shared/helpers/validadores';
import { Socio } from '../../../shared/models/socio.model';
import { NotificacionService } from '../../../shared/services/notificacion.service';
import { SocioService } from '../../../shared/services/socio.service';

export interface DatosFrmSocio {
  // Sin socio el formulario crea uno nuevo (con usuario y contraseña).
  socio?: Socio;
}

interface ModeloSocio {
  cedula: string;
  nombre_completo: string;
  fecha_nacimiento: string;
  telefono: string;
  username: string;
  password: string;
}

@Component({
  selector: 'app-frm-socio',
  imports: [
    FormRoot,
    FormField,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatProgressSpinnerModule,
  ],
  templateUrl: './frm-socio.html',
})
export class FrmSocio {
  private readonly socios = inject(SocioService);
  private readonly notificacion = inject(NotificacionService);
  private readonly dialogo = inject(MatDialogRef<FrmSocio, boolean>);
  private readonly socio = inject<DatosFrmSocio>(MAT_DIALOG_DATA)?.socio;

  protected readonly esNuevo = !this.socio;

  private readonly modelo = signal<ModeloSocio>({
    cedula: this.socio?.cedula ?? '',
    nombre_completo: this.socio?.nombre_completo ?? '',
    fecha_nacimiento: this.socio?.fecha_nacimiento ?? '',
    telefono: this.socio?.telefono ?? '',
    username: '',
    password: '',
  });

  protected readonly formulario = form(
    this.modelo,
    (campo) => {
      reglaCedula(campo.cedula);
      reglaNombreCompleto(campo.nombre_completo);
      reglaFechaNacimiento(campo.fecha_nacimiento);
      reglaTelefono(campo.telefono);
      // Usuario y contraseña solo se piden al crear; luego se gestionan en Usuarios.
      if (this.esNuevo) {
        reglaUsername(campo.username);
        reglaPassword(campo.password);
      }
    },
    { submission: { action: (campos) => this.guardar(campos) } },
  );

  protected readonly error = computed(() => errorGeneral(this.formulario));

  private async guardar(campos: FieldTree<ModeloSocio>): Promise<TreeValidationResult> {
    const { username, password, telefono, ...datos } = this.modelo();
    const opciones = { context: sinAviso() };
    try {
      const respuesta = this.socio
        ? await firstValueFrom(
            this.socios.actualizar(
              this.socio.id,
              { ...datos, telefono: telefono || null },
              opciones,
            ),
          )
        : await firstValueFrom(
            this.socios.crear(
              { ...datos, ...(telefono ? { telefono } : {}), username, password },
              opciones,
            ),
          );
      this.notificacion.exito(respuesta.message);
      this.dialogo.close(true);
      return undefined;
    } catch (error) {
      return erroresDelServidor(error, campos);
    }
  }
}
