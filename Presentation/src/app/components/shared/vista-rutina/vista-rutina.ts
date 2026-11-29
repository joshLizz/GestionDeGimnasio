import { DatePipe } from '@angular/common';
import { Component, computed, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatTabsModule } from '@angular/material/tabs';
import { diaSemanaDe, hoyISO } from '../../../shared/helpers/fechas';
import { DIAS_SEMANA } from '../../../shared/models/clase.model';
import { RutinaDetalle } from '../../../shared/models/rutina.model';
import { PrintService } from '../../../shared/services/print.service';

// Rutina organizada por día de la semana en pestañas (solo los días que tienen ejercicios).
// La usan el admin y el entrenador al consultar, y el socio en "Mi rutina".
@Component({
  selector: 'app-vista-rutina',
  imports: [DatePipe, MatTabsModule, MatIconModule],
  templateUrl: './vista-rutina.html',
})
export class VistaRutina {
  readonly rutina = input.required<RutinaDetalle>();

  protected readonly dias = computed(() =>
    DIAS_SEMANA.map((dia) => ({
      ...dia,
      ejercicios: this.rutina()
        .ejercicios.filter((e) => e.dia_semana === dia.valor)
        .sort((a, b) => a.orden - b.orden),
    })).filter((dia) => dia.ejercicios.length > 0),
  );

  // Abre en la pestaña de hoy si ese día tiene ejercicios.
  protected readonly pestanaInicial = computed(() =>
    Math.max(
      0,
      this.dias().findIndex((d) => d.valor === diaSemanaDe(hoyISO())),
    ),
  );
}

export function imprimirRutina(impresion: PrintService, rutina: RutinaDetalle): Promise<void> {
  const nombreDia = (valor: number) => DIAS_SEMANA[valor - 1].nombre;
  return impresion.pdf({
    titulo: `Rutina: ${rutina.nombre}`,
    subtitulo: `${rutina.nombre_socio} · Entrenador ${rutina.nombre_entrenador} · Desde ${rutina.fecha_inicio}${rutina.fecha_fin ? ` hasta ${rutina.fecha_fin}` : ''}`,
    columnas: ['Día', 'Ejercicio', 'Grupo', 'Series', 'Reps', 'Peso (kg)', 'Notas'],
    filas: [...rutina.ejercicios]
      .sort((a, b) => a.dia_semana - b.dia_semana || a.orden - b.orden)
      .map((e) => [
        nombreDia(e.dia_semana),
        e.nombre_ejercicio,
        e.grupo_muscular,
        e.series,
        e.repeticiones,
        e.peso_kg,
        e.notas,
      ]),
    archivo: `rutina-${rutina.nombre_socio.split(' ')[0].toLowerCase()}`,
    horizontal: true,
  });
}
