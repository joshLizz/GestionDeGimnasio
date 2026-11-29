import { Component, computed, inject, signal } from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { desdeISO, rangoPorDefecto } from '../../../shared/helpers/fechas';
import { mensajeDeRecurso, numero } from '../../../shared/helpers/formato';
import { valorDe } from '../../../shared/services/api';
import { DatosExportacion, PrintService } from '../../../shared/services/print.service';
import { ReporteService } from '../../../shared/services/reporte.service';
import { GraficoBarras } from '../../shared/grafico-barras/grafico-barras';
import { GraficoLinea } from '../../shared/grafico-linea/grafico-linea';

const fechaCorta = (iso: string) =>
  desdeISO(iso).toLocaleDateString('es-CR', { day: 'numeric', month: 'short' });

@Component({
  selector: 'app-reporte-asistencia',
  imports: [
    FormField,
    GraficoBarras,
    GraficoLinea,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatProgressBarModule,
  ],
  templateUrl: './reporte-asistencia.html',
})
export class ReporteAsistencia {
  private readonly impresion = inject(PrintService);

  protected readonly modelo = signal(rangoPorDefecto());
  protected readonly filtro = form(this.modelo);
  protected readonly recurso = inject(ReporteService).asistencia(this.modelo);
  protected readonly datos = valorDe(this.recurso);
  protected readonly error = computed(() =>
    this.recurso.error() ? mensajeDeRecurso(this.recurso.error()) : null,
  );
  protected readonly numero = numero;

  protected readonly porDia = computed(() =>
    (this.datos()?.por_dia ?? []).map((d) => ({ etiqueta: fechaCorta(d.fecha), valor: d.total })),
  );
  protected readonly porHora = computed(() =>
    (this.datos()?.por_hora ?? []).map((h) => ({ etiqueta: `${h.hora}:00`, valor: h.total })),
  );
  protected readonly porDiaSemana = computed(() =>
    (this.datos()?.por_dia_semana ?? []).map((d) => ({
      etiqueta: d.nombre_dia.slice(0, 3),
      valor: d.total,
    })),
  );

  // La franja con más entradas, para resaltarla en el resumen.
  protected readonly horaPico = computed(() => {
    const horas = this.datos()?.por_hora ?? [];
    return horas.length ? horas.reduce((max, h) => (h.total > max.total ? h : max)).franja : null;
  });

  protected exportar(formato: 'pdf' | 'csv'): void {
    const d = this.datos();
    if (!d) {
      return;
    }
    const datos: DatosExportacion = {
      titulo: 'Reporte de asistencia',
      subtitulo: `Del ${d.desde} al ${d.hasta} · ${d.total} entradas de ${d.socios_distintos} socios`,
      columnas: ['Agrupación', 'Detalle', 'Entradas'],
      filas: [
        ...d.por_dia.map((x) => ['Día', x.fecha, x.total]),
        ...d.por_hora.map((x) => ['Franja horaria', x.franja, x.total]),
        ...d.por_dia_semana.map((x) => ['Día de la semana', x.nombre_dia, x.total]),
      ],
      archivo: 'reporte-asistencia',
    };
    if (formato === 'pdf') {
      void this.impresion.pdf(datos);
    } else {
      this.impresion.csv(datos);
    }
  }
}
