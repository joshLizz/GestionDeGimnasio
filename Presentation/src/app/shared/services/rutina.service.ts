import { HttpClient } from '@angular/common/http';
import { Injectable, Signal, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { recursoPaginado } from '../helpers/recurso-paginado';
import { RespuestaAccion, RespuestaData } from '../models/api.model';
import {
  FiltroRutinas,
  Rutina,
  RutinaCambios,
  RutinaDetalle,
  RutinaNueva,
} from '../models/rutina.model';
import { API, OpcionesEscritura, recursoData } from './api';

const URL = `${API}/rutinas`;

@Injectable({ providedIn: 'root' })
export class RutinaService {
  private readonly http = inject(HttpClient);

  listado(filtros: Signal<FiltroRutinas>) {
    return recursoPaginado<Rutina>(URL, filtros);
  }

  detalle(id: Signal<number | null | undefined>) {
    return recursoData<RutinaDetalle>(() => (id() ? `${URL}/${id()}` : undefined));
  }

  // Lectura puntual para abrir el formulario de edición o imprimir con los datos actuales.
  obtener(id: number): Observable<RutinaDetalle> {
    return this.http
      .get<RespuestaData<RutinaDetalle>>(`${URL}/${id}`)
      .pipe(map((respuesta) => respuesta.data));
  }

  // data es null si el socio no tiene una rutina activa.
  activaDelSocio(socioId: Signal<number | null | undefined>) {
    return recursoData<RutinaDetalle | null>(() =>
      socioId() ? `${URL}/socio/${socioId()}/activa` : undefined,
    );
  }

  obtenerActiva(socioId: number): Observable<RutinaDetalle | null> {
    return this.http
      .get<RespuestaData<RutinaDetalle | null>>(`${URL}/socio/${socioId}/activa`)
      .pipe(map((respuesta) => respuesta.data));
  }

  // Historial sin ejercicios.
  delSocio(socioId: Signal<number | null | undefined>) {
    return recursoData<Rutina[]>(() => (socioId() ? `${URL}/socio/${socioId()}` : undefined));
  }

  // Asignar una rutina nueva finaliza la activa anterior del socio.
  crear(rutina: RutinaNueva, opciones?: OpcionesEscritura) {
    return this.http.post<RespuestaAccion<RutinaDetalle>>(URL, rutina, opciones);
  }

  // Si se envían ejercicios, reemplazan la lista completa.
  actualizar(id: number, cambios: RutinaCambios, opciones?: OpcionesEscritura) {
    return this.http.put<RespuestaAccion<RutinaDetalle>>(`${URL}/${id}`, cambios, opciones);
  }

  // 409 si ya está finalizada.
  finalizar(id: number, opciones?: OpcionesEscritura) {
    return this.http.patch<RespuestaAccion<RutinaDetalle>>(`${URL}/finalizar/${id}`, {}, opciones);
  }

  eliminar(id: number, opciones?: OpcionesEscritura) {
    return this.http.delete<RespuestaAccion>(`${URL}/${id}`, opciones);
  }
}
