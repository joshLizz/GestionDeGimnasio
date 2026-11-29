import { Component, computed, inject, signal } from '@angular/core';
import {
  FieldTree,
  FormField,
  FormRoot,
  TreeValidationResult,
  form,
  required,
  validate,
} from '@angular/forms/signals';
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
  reglaNombreCompleto,
  reglaPassword,
  reglaUsername,
} from '../../../shared/helpers/validadores';
import { Usuario } from '../../../shared/models/usuario.model';
import { NotificacionService } from '../../../shared/services/notificacion.service';
import { UsuarioService } from '../../../shared/services/usuario.service';

// crear: alta de un administrador. restablecer: nueva contraseña para cualquier usuario (cierra su sesión).
export type DatosFrmUsuario = { modo: 'crear' } | { modo: 'restablecer'; usuario: Usuario };

interface ModeloUsuario {
  username: string;
  nombre_completo: string;
  password: string;
  confirmacion: string;
}

@Component({
  selector: 'app-frm-usuario',
  imports: [
    FormRoot,
    FormField,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatProgressSpinnerModule,
  ],
  templateUrl: './frm-usuario.html',
})
export class FrmUsuario {
  private readonly usuarios = inject(UsuarioService);
  private readonly notificacion = inject(NotificacionService);
  private readonly dialogo = inject(MatDialogRef<FrmUsuario, boolean>);
  private readonly datos = inject<DatosFrmUsuario>(MAT_DIALOG_DATA);

  protected readonly usuario = this.datos.modo === 'restablecer' ? this.datos.usuario : null;

  private readonly modelo = signal<ModeloUsuario>({
    username: '',
    nombre_completo: '',
    password: '',
    confirmacion: '',
  });

  protected readonly formulario = form(
    this.modelo,
    (campo) => {
      if (!this.usuario) {
        reglaUsername(campo.username);
        reglaNombreCompleto(campo.nombre_completo);
      }
      reglaPassword(campo.password);
      required(campo.confirmacion, { message: 'Confirme la contraseña.' });
      validate(campo.confirmacion, ({ value, valueOf }) =>
        value() && value() !== valueOf(campo.password)
          ? { kind: 'noCoincide', message: 'Las contraseñas no coinciden.' }
          : undefined,
      );
    },
    { submission: { action: (campos) => this.guardar(campos) } },
  );

  protected readonly error = computed(() => errorGeneral(this.formulario));

  private async guardar(campos: FieldTree<ModeloUsuario>): Promise<TreeValidationResult> {
    const { username, nombre_completo, password } = this.modelo();
    const opciones = { context: sinAviso() };
    try {
      const respuesta = this.usuario
        ? await firstValueFrom(
            this.usuarios.restablecerPassword(this.usuario.id, password, opciones),
          )
        : await firstValueFrom(
            this.usuarios.crearAdministrador({ username, nombre_completo, password }, opciones),
          );
      this.notificacion.exito(respuesta.message);
      this.dialogo.close(true);
      return undefined;
    } catch (error) {
      return erroresDelServidor(error, campos);
    }
  }
}
