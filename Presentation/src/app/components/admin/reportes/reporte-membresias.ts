import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { RouterLink } from '@angular/router';
import { hoyISO } from '../../../shared/helpers/fechas';
import { mensajeDeRecurso, numero } from '../../../shared/helpers/formato';
import { valorDe } from '../../../shared/services/api';
import { DatosExportacion, PrintService } from '../../../shared/services/print.service';
import { ReporteService } from '../../../shared/services/reporte.service';
import { GraficoBarras } from '../../shared/grafico-barras/grafico-barras';

// Orden y colores fijos (validados para daltonismo sobre el fondo oscuro); cada parte lleva su etiqueta y valor visibles.
const ESTADOS = [
  { clave: 'activas', nombre: 'Activas', color: '#465fff' },
  { clave: 'vencidas', nombre: 'Vencidas', color: '#e76624' },
  { clave: 'canceladas', nombre: 'Canceladas', color: '#00a888' },
  { clave: 'programadas', nombre: 'Programadas', color: '#d28e05' },
] as const;

@Component({
  selector: 'app-reporte-membresias',
  imports: [
    RouterLink,
    DatePipe,
    FormField,
    GraficoBarras,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatProgressBarModule,
  ],
  templateUrl: './reporte-membresias.html',
})
export class ReporteMembresias {
  private readonly impresion = inject(PrintService);

  protected readonly modelo = signal({ fecha_corte: hoyISO() });
  protected readonly filtro = form(this.modelo);
  protected readonly recurso = inject(ReporteService).membresias(
    computed(() => this.modelo().fecha_corte || undefined),
  );
  protected readonly datos = valorDe(this.recurso);
  protected readonly error = computed(() =>
    this.recurso.error() ? mensajeDeRecurso(this.recurso.error()) : null,
  );
  protected readonly numero = numero;

  protected readonly partes = computed(() => {
    const d = this.datos();
    if (!d) {
      return [];
    }
    const total = ESTADOS.reduce((suma, e) => suma + d[e.clave], 0) || 1;
    return ESTADOS.map((e) => ({
      ...e,
      valor: d[e.clave],
      porcentaje: (d[e.clave] * 100) / total,
    }));
  });

  protected readonly porPlan = computed(() =>
    (this.datos()?.por_plan ?? []).map((p) => ({ etiqueta: p.nombre_plan, valor: p.activas })),
  );

  protected exportar(formato: 'pdf' | 'csv'): void {
    const d = this.datos();
    if (!d) {
      return;
    }
    const datos: DatosExportacion = {
      titulo: 'Reporte de membresías',
      subtitulo: `Fecha de corte ${d.fecha_corte}`,
      columnas: ['Sección', 'Detalle', 'Cantidad', 'Vence'],
      filas: [
        ...this.partes().map((p) => ['Estado', p.nombre, p.valor, '']),
        ...d.por_plan.map((p) => ['Activas por plan', p.nombre_plan, p.activas, '']),
        ...d.por_vencer.map((v) => [
          'Por vencer',
          `${v.nombre_socio} · ${v.nombre_plan}`,
          v.dias_restantes,
          v.fecha_fin,
        ]),
      ],
      archivo: 'reporte-membresias',
    };
    if (formato === 'pdf') {
      void this.impresion.pdf(datos);
    } else {
      this.impresion.csv(datos);
    }
  }
}
