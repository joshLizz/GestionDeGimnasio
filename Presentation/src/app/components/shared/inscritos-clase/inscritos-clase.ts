import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatChipsModule } from '@angular/material/chips';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { fechasParaReservar, horaCorta } from '../../../shared/helpers/fechas';
import { describirClase } from '../../../shared/helpers/formato';
import { Clase } from '../../../shared/models/clase.model';
import { listaDe } from '../../../shared/services/api';
import { ClaseService } from '../../../shared/services/clase.service';
import { PrintService } from '../../../shared/services/print.service';

// Lista de inscritos de una clase en una fecha. La usan el admin (Clases) y el entrenador (Mis clases);
// el backend solo deja al entrenador consultar sus propias clases.
@Component({
  selector: 'app-inscritos-clase',
  imports: [
    MatDialogModule,
    MatButtonModule,
    MatIconModule,
    MatChipsModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressBarModule,
  ],
  templateUrl: './inscritos-clase.html',
})
export class InscritosClase {
  protected readonly clase = inject<{ clase: Clase }>(MAT_DIALOG_DATA).clase;
  private readonly impresion = inject(PrintService);

  protected readonly titulo = describirClase(this.clase);
  protected readonly horario = `${horaCorta(this.clase.hora_inicio)} – ${horaCorta(this.clase.hora_fin)}`;
  protected readonly proximas = fechasParaReservar(this.clase.dia_semana);
  protected readonly fecha = signal(this.proximas[0]);

  private readonly recurso = inject(ClaseService).inscritos(signal(this.clase.id), this.fecha);
  protected readonly cargando = this.recurso.isLoading;
  protected readonly inscritos = listaDe(this.recurso);
  protected readonly activos = computed(() =>
    this.inscritos().filter((i) => i.estado !== 'Cancelada'),
  );

  protected imprimir(): void {
    void this.impresion.pdf({
      titulo: `Lista de asistencia · ${this.titulo}`,
      subtitulo: `${this.fecha()} · ${this.horario} · ${this.activos().length} de ${this.clase.cupo_maximo} cupos`,
      columnas: ['Cédula', 'Socio', 'Estado', 'Firma'],
      filas: this.activos().map((i) => [i.cedula, i.socio, i.estado, '']),
      archivo: `inscritos-${this.fecha()}`,
    });
  }
}
