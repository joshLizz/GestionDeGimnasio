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
import { MatSelectModule } from '@angular/material/select';
import { firstValueFrom } from 'rxjs';
import {
  errorGeneral,
  erroresDelServidor,
  sinAviso,
} from '../../../shared/helpers/errores-formulario';
import {
  reglaNombreCompleto,
  reglaPassword,
  reglaTelefono,
  reglaUsername,
} from '../../../shared/helpers/validadores';
import { Entrenador, EntrenadorCambios } from '../../../shared/models/entrenador.model';
import { listaDe } from '../../../shared/services/api';
import { CatalogoService } from '../../../shared/services/catalogo.service';
import { EntrenadorService } from '../../../shared/services/entrenador.service';
import { NotificacionService } from '../../../shared/services/notificacion.service';

// admin: crear o editar cualquier campo. perfil: el propio entrenador, que solo cambia teléfono y certificación.
export interface DatosFrmEntrenador {
  entrenador?: Entrenador;
  modo?: 'admin' | 'perfil';
}

interface ModeloEntrenador {
  nombre_completo: string;
  disciplina_id: number | null;
  certificacion: string;
  telefono: string;
  username: string;
  password: string;
}

@Component({
  selector: 'app-frm-entrenador',
  imports: [
    FormRoot,
    FormField,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatProgressSpinnerModule,
  ],
  templateUrl: './frm-entrenador.html',
})
export class FrmEntrenador {
  private readonly entrenadores = inject(EntrenadorService);
  private readonly notificacion = inject(NotificacionService);
  private readonly dialogo = inject(MatDialogRef<FrmEntrenador, boolean>);
  private readonly datos = inject<DatosFrmEntrenador>(MAT_DIALOG_DATA);

  protected readonly entrenador = this.datos.entrenador;
  protected readonly esPerfil = this.datos.modo === 'perfil';
  protected readonly esNuevo = !this.entrenador;
  protected readonly disciplinas = listaDe(inject(CatalogoService).disciplinas());

  private readonly modelo = signal<ModeloEntrenador>({
    nombre_completo: this.entrenador?.nombre_completo ?? '',
    disciplina_id: this.entrenador?.disciplina_id ?? null,
    certificacion: this.entrenador?.certificacion ?? '',
    telefono: this.entrenador?.telefono ?? '',
    username: '',
    password: '',
  });

  protected readonly formulario = form(
    this.modelo,
    (campo) => {
      if (!this.esPerfil) {
        reglaNombreCompleto(campo.nombre_completo);
        required(campo.disciplina_id, { message: 'Elija la disciplina.' });
      }
      validate(campo.certificacion, ({ value }) => {
        const texto = value().trim();
        return texto && (texto.length < 3 || texto.length > 150)
          ? { kind: 'longitud', message: 'La certificación debe tener entre 3 y 150 caracteres.' }
          : undefined;
      });
      reglaTelefono(campo.telefono);
      if (this.esNuevo) {
        reglaUsername(campo.username);
        reglaPassword(campo.password);
      }
    },
    { submission: { action: (campos) => this.guardar(campos) } },
  );

  protected readonly error = computed(() => errorGeneral(this.formulario));

  private async guardar(campos: FieldTree<ModeloEntrenador>): Promise<TreeValidationResult> {
    const m = this.modelo();
    const opcionales = {
      certificacion: m.certificacion.trim() || null,
      telefono: m.telefono.trim() || null,
    };
    const opciones = { context: sinAviso() };
    try {
      let respuesta;
      if (this.entrenador) {
        const cambios: EntrenadorCambios = this.esPerfil
          ? opcionales
          : { ...opcionales, nombre_completo: m.nombre_completo, disciplina_id: m.disciplina_id! };
        respuesta = await firstValueFrom(
          this.entrenadores.actualizar(this.entrenador.id, cambios, opciones),
        );
      } else {
        respuesta = await firstValueFrom(
          this.entrenadores.crear(
            {
              nombre_completo: m.nombre_completo,
              disciplina_id: m.disciplina_id!,
              username: m.username,
              password: m.password,
              ...(opcionales.certificacion ? { certificacion: opcionales.certificacion } : {}),
              ...(opcionales.telefono ? { telefono: opcionales.telefono } : {}),
            },
            opciones,
          ),
        );
      }
      this.notificacion.exito(respuesta.message);
      this.dialogo.close(true);
      return undefined;
    } catch (error) {
      return erroresDelServidor(error, campos);
    }
  }
}
