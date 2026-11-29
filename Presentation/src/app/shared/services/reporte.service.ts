import { Injectable, Signal, signal } from '@angular/core';
import {
  Dashboard,
  FiltroIngresos,
  FiltroOcupacion,
  RangoFechas,
  ReporteAsistencia,
  ReporteIngresos,
  ReporteMembresias,
  ReporteOcupacion,
} from '../models/reporte.model';
import { API, recursoData } from './api';

const URL = `${API}/reportes`;

// Cada reporte se vuelve a pedir al cambiar su filtro. Sin fechas, el backend usa los últimos 90 días;
// un rango de más de 366 días devuelve 422.
@Injectable({ providedIn: 'root' })
export class ReporteService {
  dashboard() {
    return recursoData<Dashboard>(() => `${URL}/dashboard`);
  }

  ingresos(filtro: Signal<FiltroIngresos> = signal({})) {
    return recursoData<ReporteIngresos>(() => `${URL}/ingresos`, filtro);
  }

  membresias(fechaCorte: Signal<string | undefined> = signal(undefined)) {
    return recursoData<ReporteMembresias>(
      () => `${URL}/membresias`,
      () => ({ fecha_corte: fechaCorte() }),
    );
  }

  asistencia(rango: Signal<RangoFechas> = signal({})) {
    return recursoData<ReporteAsistencia>(() => `${URL}/asistencia`, rango);
  }

  // Disponible también para el entrenador (el backend limita a sus clases).
  ocupacion(filtro: Signal<FiltroOcupacion> = signal({})) {
    return recursoData<ReporteOcupacion>(() => `${URL}/ocupacion`, filtro);
  }
}
