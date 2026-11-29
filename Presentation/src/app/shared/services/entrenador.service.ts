import { HttpClient } from '@angular/common/http';
import { Injectable, Signal, inject } from '@angular/core';
import { recursoPaginado } from '../helpers/recurso-paginado';
import { RespuestaAccion } from '../models/api.model';
import {
  Entrenador,
  EntrenadorCambios,
  EntrenadorNuevo,
  FiltroEntrenadores,
} from '../models/entrenador.model';
import { API, OpcionesEscritura, recursoData } from './api';

const URL = `${API}/entrenadores`;

@Injectable({ providedIn: 'root' })
export class EntrenadorService {
  private readonly http = inject(HttpClient);

  listado(filtros: Signal<FiltroEntrenadores>) {
    return recursoPaginado<Entrenador>(URL, filtros);
  }

  todos() {
    return recursoData<Entrenador[]>(() => URL);
  }

  detalle(id: Signal<number | null | undefined>) {
    return recursoData<Entrenador>(() => (id() ? `${URL}/${id()}` : undefined));
  }

  crear(entrenador: EntrenadorNuevo, opciones?: OpcionesEscritura) {
    return this.http.post<RespuestaAccion<Entrenador>>(URL, entrenador, opciones);
  }

  // En su propio perfil el entrenador solo envía telefono y certificacion.
  actualizar(id: number, cambios: EntrenadorCambios, opciones?: OpcionesEscritura) {
    return this.http.put<RespuestaAccion<Entrenador>>(`${URL}/${id}`, cambios, opciones);
  }

  // 409 si tiene clases o rutinas: desactivar su usuario en su lugar.
  eliminar(id: number, opciones?: OpcionesEscritura) {
    return this.http.delete<RespuestaAccion>(`${URL}/${id}`, opciones);
  }
}
