import { Component, computed, inject, signal } from '@angular/core';
import {
  FieldTree,
  FormField,
  FormRoot,
  TreeValidationResult,
  form,
  max,
  min,
  required,
  validate,
} from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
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
import { horaCorta } from '../../../shared/helpers/fechas';
import { REGLAS, coincideCon } from '../../../shared/helpers/validadores';
import { Clase, ClaseNueva, DIAS_SEMANA, DiaSemana } from '../../../shared/models/clase.model';
import { listaDe } from '../../../shared/services/api';
import { CatalogoService } from '../../../shared/services/catalogo.service';
import { ClaseService } from '../../../shared/services/clase.service';
import { EntrenadorService } from '../../../shared/services/entrenador.service';
import { NotificacionService } from '../../../shared/services/notificacion.service';

export interface DatosFrmClase {
  clase?: Clase;
  dia?: DiaSemana;
}

interface ModeloClase {
  disciplina_id: number | null;
  entrenador_id: number | null;
  dia_semana: DiaSemana | null;
  hora_inicio: string;
  hora_fin: string;
  cupo_maximo: number;
  sala: string;
  activa: boolean;
}

const minutos = (hora: string) => Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3, 5));

@Component({
  selector: 'app-frm-clase',
  imports: [
    FormRoot,
    FormField,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatCheckboxModule,
    MatButtonModule,
    MatProgressSpinnerModule,
  ],
  templateUrl: './frm-clase.html',
})
export class FrmClase {
  private readonly clases = inject(ClaseService);
  private readonly notificacion = inject(NotificacionService);
  private readonly dialogo = inject(MatDialogRef<FrmClase, boolean>);
  private readonly datos = inject<DatosFrmClase>(MAT_DIALOG_DATA);
  protected readonly clase = this.datos.clase;

  protected readonly dias = DIAS_SEMANA;
  protected readonly disciplinas = listaDe(inject(CatalogoService).disciplinas());
  protected readonly entrenadores = listaDe(inject(EntrenadorService).todos());

  private readonly modelo = signal<ModeloClase>({
    disciplina_id: this.clase?.disciplina_id ?? null,
    entrenador_id: this.clase?.entrenador_id ?? null,
    dia_semana: this.clase?.dia_semana ?? this.datos.dia ?? null,
    hora_inicio: horaCorta(this.clase?.hora_inicio) || '06:00',
    hora_fin: horaCorta(this.clase?.hora_fin) || '07:00',
    cupo_maximo: this.clase?.cupo_maximo ?? 20,
    sala: this.clase?.sala ?? '',
    activa: this.clase?.activa ?? true,
  });

  protected readonly formulario = form(
    this.modelo,
    (campo) => {
      required(campo.disciplina_id, { message: 'Elija la disciplina.' });
      required(campo.entrenador_id, { message: 'Elija el entrenador.' });
      required(campo.dia_semana, { message: 'Elija el día.' });
      required(campo.hora_inicio, { message: 'Indique la hora de inicio.' });
      coincideCon(campo.hora_inicio, REGLAS.hora);
      required(campo.hora_fin, { message: 'Indique la hora de fin.' });
      coincideCon(campo.hora_fin, REGLAS.hora);
      // Mismas reglas que ClaseValidator: de 05:00 a 22:00 y entre 30 y 180 minutos.
      validate(campo.hora_fin, ({ value, valueOf }) => {
        const inicio = valueOf(campo.hora_inicio);
        const fin = value();
        if (!REGLAS.hora.regex.test(inicio) || !REGLAS.hora.regex.test(fin)) {
          return undefined;
        }
        if (minutos(fin) <= minutos(inicio)) {
          return { kind: 'orden', message: 'La hora de fin debe ser posterior a la de inicio.' };
        }
        if (minutos(inicio) < minutos('05:00') || minutos(fin) > minutos('22:00')) {
          return { kind: 'horario', message: 'La clase debe estar entre las 05:00 y las 22:00.' };
        }
        const duracion = minutos(fin) - minutos(inicio);
        return duracion < 30 || duracion > 180
          ? { kind: 'duracion', message: 'La clase debe durar entre 30 y 180 minutos.' }
          : undefined;
      });
      required(campo.cupo_maximo, { message: 'Indique el cupo.' });
      min(campo.cupo_maximo, 1, { message: 'El cupo debe estar entre 1 y 100.' });
      max(campo.cupo_maximo, 100, { message: 'El cupo debe estar entre 1 y 100.' });
      validate(campo.sala, ({ value }) => {
        const sala = value().trim();
        return sala && (sala.length < 2 || sala.length > 50)
          ? { kind: 'sala', message: 'La sala debe tener entre 2 y 50 caracteres.' }
          : undefined;
      });
    },
    { submission: { action: (campos) => this.guardar(campos) } },
  );

  protected readonly error = computed(() => errorGeneral(this.formulario));

  private async guardar(campos: FieldTree<ModeloClase>): Promise<TreeValidationResult> {
    const m = this.modelo();
    const datos: ClaseNueva = {
      disciplina_id: m.disciplina_id!,
      entrenador_id: m.entrenador_id!,
      dia_semana: m.dia_semana!,
      hora_inicio: m.hora_inicio,
      hora_fin: m.hora_fin,
      cupo_maximo: m.cupo_maximo,
      activa: m.activa,
      ...(m.sala.trim() ? { sala: m.sala.trim() } : {}),
    };
    const opciones = { context: sinAviso() };
    try {
      const respuesta = this.clase
        ? await firstValueFrom(this.clases.actualizar(this.clase.id, datos, opciones))
        : await firstValueFrom(this.clases.crear(datos, opciones));
      this.notificacion.exito(respuesta.message);
      this.dialogo.close(true);
      return undefined;
    } catch (error) {
      return erroresDelServidor(error, campos);
    }
  }
}
