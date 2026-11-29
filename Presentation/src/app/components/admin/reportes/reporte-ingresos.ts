import { Component, computed, inject, signal } from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { rangoPorDefecto } from '../../../shared/helpers/fechas';
import { colones, mensajeDeRecurso, mesCorto, numero } from '../../../shared/helpers/formato';
import { listaDe, valorDe } from '../../../shared/services/api';
import { PlanService } from '../../../shared/services/plan.service';
import { DatosExportacion, PrintService } from '../../../shared/services/print.service';
import { ReporteService } from '../../../shared/services/reporte.service';
import { GraficoBarras } from '../../shared/grafico-barras/grafico-barras';

@Component({
  selector: 'app-reporte-ingresos',
  imports: [
    FormField,
    GraficoBarras,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatIconModule,
    MatProgressBarModule,
  ],
  templateUrl: './reporte-ingresos.html',
})
export class ReporteIngresos {
  private readonly impresion = inject(PrintService);

  protected readonly planes = listaDe(inject(PlanService).lista());
  protected readonly modelo = signal({ ...rangoPorDefecto(), plan_id: '' as number | '' });
  protected readonly filtro = form(this.modelo);

  protected readonly recurso = inject(ReporteService).ingresos(
    computed(() => {
      const { plan_id, ...rango } = this.modelo();
      return { ...rango, plan_id: plan_id || undefined };
    }),
  );
  protected readonly datos = valorDe(this.recurso);
  protected readonly error = computed(() =>
    this.recurso.error() ? mensajeDeRecurso(this.recurso.error()) : null,
  );

  protected readonly colones = colones;
  protected readonly numero = numero;
  protected readonly mesCorto = mesCorto;

  protected readonly porMes = computed(() =>
    (this.datos()?.por_mes ?? []).map((m) => ({ etiqueta: mesCorto(m.mes), valor: m.total })),
  );
  protected readonly porPlan = computed(() =>
    (this.datos()?.por_plan ?? []).map((p) => ({ etiqueta: p.nombre_plan, valor: p.total })),
  );
  protected readonly porMetodo = computed(() =>
    (this.datos()?.por_metodo ?? []).map((m) => ({ etiqueta: m.metodo, valor: m.total })),
  );

  protected exportar(formato: 'pdf' | 'csv'): void {
    const d = this.datos();
    if (!d) {
      return;
    }
    const datos: DatosExportacion = {
      titulo: 'Reporte de ingresos',
      subtitulo: `Del ${d.desde} al ${d.hasta} · Total ${colones(d.total)} en ${d.pagos} pagos`,
      columnas: ['Agrupación', 'Detalle', 'Pagos', 'Total (₡)'],
      filas: [
        ...d.por_mes.map((m) => ['Mes', mesCorto(m.mes), m.pagos, m.total]),
        ...d.por_plan.map((p) => ['Plan', p.nombre_plan, p.pagos, p.total]),
        ...d.por_metodo.map((m) => ['Método', m.metodo, m.pagos, m.total]),
      ],
      archivo: 'reporte-ingresos',
    };
    if (formato === 'pdf') {
      void this.impresion.pdf(datos);
    } else {
      this.impresion.csv(datos);
    }
  }
}
