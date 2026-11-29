import { Component, computed, inject, signal } from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { horaCorta, rangoPorDefecto } from '../../../shared/helpers/fechas';
import {
  describirClase,
  mensajeDeRecurso,
  numero,
  porcentaje,
} from '../../../shared/helpers/formato';
import { Roles } from '../../../shared/models/roles';
import { listaDe, valorDe } from '../../../shared/services/api';
import { AuthService } from '../../../shared/services/auth.service';
import { CatalogoService } from '../../../shared/services/catalogo.service';
import { EntrenadorService } from '../../../shared/services/entrenador.service';
import { DatosExportacion, PrintService } from '../../../shared/services/print.service';
import { ReporteService } from '../../../shared/services/reporte.service';
import { GraficoBarras } from '../../shared/grafico-barras/grafico-barras';

// También lo usa el entrenador: el backend limita los datos a sus clases, así que no ve el filtro de entrenador.
@Component({
  selector: 'app-reporte-ocupacion',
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
  templateUrl: './reporte-ocupacion.html',
})
export class ReporteOcupacion {
  private readonly impresion = inject(PrintService);
  protected readonly esAdmin = inject(AuthService).rol() === Roles.Admin;

  protected readonly disciplinas = listaDe(inject(CatalogoService).disciplinas());
  protected readonly entrenadores = this.esAdmin
    ? listaDe(inject(EntrenadorService).todos())
    : signal([]);

  protected readonly modelo = signal({
    ...rangoPorDefecto(),
    disciplina_id: '' as number | '',
    entrenador_id: '' as number | '',
  });
  protected readonly filtro = form(this.modelo);

  protected readonly recurso = inject(ReporteService).ocupacion(
    computed(() => {
      const { disciplina_id, entrenador_id, ...rango } = this.modelo();
      return {
        ...rango,
        disciplina_id: disciplina_id || undefined,
        entrenador_id: entrenador_id || undefined,
      };
    }),
  );
  protected readonly datos = valorDe(this.recurso);
  protected readonly error = computed(() =>
    this.recurso.error() ? mensajeDeRecurso(this.recurso.error()) : null,
  );

  protected readonly numero = numero;
  protected readonly porcentaje = porcentaje;
  protected readonly horaCorta = horaCorta;
  protected readonly describirClase = describirClase;

  protected readonly porClase = computed(() =>
    [...(this.datos()?.clases ?? [])]
      .sort((a, b) => b.ocupacion - a.ocupacion)
      .map((c) => ({ etiqueta: describirClase(c), valor: c.ocupacion })),
  );

  protected exportar(formato: 'pdf' | 'csv'): void {
    const d = this.datos();
    if (!d) {
      return;
    }
    const datos: DatosExportacion = {
      titulo: 'Reporte de ocupación de clases',
      subtitulo: `Del ${d.desde} al ${d.hasta} · Ocupación general ${porcentaje(d.ocupacion_general)}`,
      columnas: [
        'Clase',
        'Entrenador',
        'Sesiones',
        'Capacidad',
        'Reservas',
        'Asistieron',
        'Ocupación %',
      ],
      filas: d.clases.map((c) => [
        describirClase(c),
        c.nombre_entrenador,
        c.sesiones,
        c.capacidad_total,
        c.reservas,
        c.asistieron,
        c.ocupacion,
      ]),
      archivo: 'reporte-ocupacion',
      horizontal: true,
    };
    if (formato === 'pdf') {
      void this.impresion.pdf(datos);
    } else {
      this.impresion.csv(datos);
    }
  }
}
