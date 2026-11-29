import { Component, computed, inject, signal } from '@angular/core';
import {
  FieldTree,
  FormField,
  FormRoot,
  TreeValidationResult,
  form,
  max,
  maxLength,
  min,
  minLength,
  required,
  validate,
} from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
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
import { Plan, PlanNuevo } from '../../../shared/models/membresia.model';
import { NotificacionService } from '../../../shared/services/notificacion.service';
import { PlanService } from '../../../shared/services/plan.service';

@Component({
  selector: 'app-frm-plan',
  imports: [
    FormRoot,
    FormField,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatCheckboxModule,
    MatButtonModule,
    MatProgressSpinnerModule,
  ],
  templateUrl: './frm-plan.html',
})
export class FrmPlan {
  private readonly planes = inject(PlanService);
  private readonly notificacion = inject(NotificacionService);
  private readonly dialogo = inject(MatDialogRef<FrmPlan, boolean>);
  protected readonly plan = inject<{ plan?: Plan }>(MAT_DIALOG_DATA)?.plan;

  private readonly modelo = signal<PlanNuevo & { activo: boolean }>({
    nombre: this.plan?.nombre ?? '',
    duracion_dias: this.plan?.duracion_dias ?? 30,
    precio: this.plan?.precio ?? 0,
    activo: this.plan?.activo ?? true,
  });

  protected readonly formulario = form(
    this.modelo,
    (campo) => {
      required(campo.nombre, { message: 'El nombre es obligatorio.' });
      minLength(campo.nombre, 3, { message: 'Debe tener entre 3 y 100 caracteres.' });
      maxLength(campo.nombre, 100, { message: 'Debe tener entre 3 y 100 caracteres.' });
      required(campo.duracion_dias, { message: 'La duración es obligatoria.' });
      min(campo.duracion_dias, 1, { message: 'La duración debe estar entre 1 y 730 días.' });
      max(campo.duracion_dias, 730, { message: 'La duración debe estar entre 1 y 730 días.' });
      validate(campo.duracion_dias, ({ value }) =>
        Number.isInteger(value())
          ? undefined
          : { kind: 'entero', message: 'Use un número entero de días.' },
      );
      required(campo.precio, { message: 'El precio es obligatorio.' });
      validate(campo.precio, ({ value }) =>
        value() > 0 && value() < 10_000_000
          ? undefined
          : { kind: 'rango', message: 'El precio debe ser mayor que 0 y menor que 10 000 000.' },
      );
    },
    { submission: { action: (campos) => this.guardar(campos) } },
  );

  protected readonly error = computed(() => errorGeneral(this.formulario));

  private async guardar(
    campos: FieldTree<PlanNuevo & { activo: boolean }>,
  ): Promise<TreeValidationResult> {
    const datos = this.modelo();
    const opciones = { context: sinAviso() };
    try {
      const respuesta = this.plan
        ? await firstValueFrom(this.planes.actualizar(this.plan.id, datos, opciones))
        : await firstValueFrom(this.planes.crear(datos, opciones));
      this.notificacion.exito(respuesta.message);
      this.dialogo.close(true);
      return undefined;
    } catch (error) {
      return erroresDelServidor(error, campos);
    }
  }
}
