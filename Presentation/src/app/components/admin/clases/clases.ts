import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { filter, switchMap } from 'rxjs';
import { colorDisciplina } from '../../../shared/helpers/disciplinas';
import { sinAviso } from '../../../shared/helpers/errores-formulario';
import { horaCorta } from '../../../shared/helpers/fechas';
import {
  esErrorDeConexion,
  mensajeDeError,
} from '../../../shared/helpers/interceptors/error.interceptor';
import { Clase, DIAS_SEMANA, DiaSemana } from '../../../shared/models/clase.model';
import { listaDe } from '../../../shared/services/api';
import { CatalogoService } from '../../../shared/services/catalogo.service';
import { ClaseService } from '../../../shared/services/clase.service';
import { EntrenadorService } from '../../../shared/services/entrenador.service';
import { NotificacionService } from '../../../shared/services/notificacion.service';
import { confirmar } from '../../forms/dialogo-general/dialogo-general';
import { FrmClase } from '../../forms/frm-clase/frm-clase';
import { InscritosClase } from '../../shared/inscritos-clase/inscritos-clase';

interface FiltroForm {
  disciplina_id: number | '';
  entrenador_id: number | '';
  estado: 'todas' | 'activas' | 'inactivas';
}

// Horario semanal de lunes a domingo. Son pocas clases (una por franja), así que se cargan todas
// y se filtran en el navegador.
@Component({
  selector: 'app-clases',
  imports: [
    FormField,
    MatFormFieldModule,
    MatSelectModule,
    MatButtonModule,
    MatIconModule,
    MatMenuModule,
    MatProgressBarModule,
  ],
  templateUrl: './clases.html',
})
export class Clases {
  private readonly clases = inject(ClaseService);
  private readonly dialogo = inject(MatDialog);
  private readonly notificacion = inject(NotificacionService);

  protected readonly recurso = this.clases.todas();
  private readonly lista = listaDe(this.recurso);
  protected readonly disciplinas = listaDe(inject(CatalogoService).disciplinas());
  protected readonly entrenadores = listaDe(inject(EntrenadorService).todos());
  protected readonly horaCorta = horaCorta;
  protected readonly colorDisciplina = colorDisciplina;

  private readonly modeloFiltro = signal<FiltroForm>({
    disciplina_id: '',
    entrenador_id: '',
    estado: 'todas',
  });
  protected readonly filtro = form(this.modeloFiltro);

  protected readonly semana = computed(() => {
    const { disciplina_id, entrenador_id, estado } = this.modeloFiltro();
    const visibles = this.lista().filter(
      (c) =>
        (!disciplina_id || c.disciplina_id === disciplina_id) &&
        (!entrenador_id || c.entrenador_id === entrenador_id) &&
        (estado === 'todas' || c.activa === (estado === 'activas')),
    );
    return DIAS_SEMANA.map((dia) => ({
      ...dia,
      clases: visibles
        .filter((c) => c.dia_semana === dia.valor)
        .sort((a, b) => a.hora_inicio.localeCompare(b.hora_inicio)),
    }));
  });

  protected abrir(clase?: Clase, dia?: DiaSemana): void {
    this.dialogo
      .open(FrmClase, { data: { clase, dia }, width: 'min(680px, 95vw)' })
      .afterClosed()
      .subscribe((guardado) => guardado && this.recurso.reload());
  }

  protected verInscritos(clase: Clase): void {
    this.dialogo.open(InscritosClase, { data: { clase }, width: 'min(560px, 95vw)' });
  }

  // 409 si tiene reservas futuras: el interceptor muestra el texto del backend.
  protected cambiarEstado(clase: Clase, activa: boolean): void {
    this.clases.actualizar(clase.id, { activa }).subscribe(() => {
      this.notificacion.exito(activa ? 'Clase activada.' : 'Clase desactivada.');
      this.recurso.reload();
    });
  }

  protected eliminar(clase: Clase): void {
    confirmar(this.dialogo, {
      titulo: 'Eliminar clase',
      mensaje: `¿Eliminar la clase de ${clase.nombre_disciplina} del ${DIAS_SEMANA[clase.dia_semana - 1].nombre.toLowerCase()} a las ${horaCorta(clase.hora_inicio)}?`,
      icono: 'delete',
      textoAceptar: 'Eliminar',
      peligro: true,
    })
      .pipe(
        filter(Boolean),
        switchMap(() => this.clases.eliminar(clase.id, { context: sinAviso() })),
      )
      .subscribe({
        next: (respuesta) => {
          this.notificacion.exito(respuesta.message);
          this.recurso.reload();
        },
        error: (error: unknown) => {
          if (error instanceof HttpErrorResponse && error.status === 409 && clase.activa) {
            confirmar(this.dialogo, {
              titulo: 'No se puede eliminar',
              mensaje: `${mensajeDeError(error)}\n\n¿Desea desactivarla en su lugar?`,
              icono: 'info',
              textoAceptar: 'Desactivar clase',
            })
              .pipe(filter(Boolean))
              .subscribe(() => this.cambiarEstado(clase, false));
          } else if (error instanceof HttpErrorResponse && !esErrorDeConexion(error.status)) {
            this.notificacion.error(mensajeDeError(error));
          }
        },
      });
  }
}
