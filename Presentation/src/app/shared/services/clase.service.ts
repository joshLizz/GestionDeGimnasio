import { HttpClient } from '@angular/common/http';
import { Injectable, Signal, inject } from '@angular/core';
import { recursoPaginado } from '../helpers/recurso-paginado';
import { RespuestaAccion } from '../models/api.model';
import {
  Clase,
  ClaseCambios,
  ClaseNueva,
  FiltroClases,
  InscritoClase,
} from '../models/clase.model';
import { API, OpcionesEscritura, recursoData } from './api';

const URL = `${API}/clases`;

@Injectable({ providedIn: 'root' })
export class ClaseService {
  private readonly http = inject(HttpClient);

  listado(filtros: Signal<FiltroClases>) {
    return recursoPaginado<Clase>(URL, filtros);
  }

  // Para quien no es admin, solo las activas. El entrenador filtra las suyas por entrenador_id === perfil_id,
  // porque el filtro "entrenador" del backend busca por nombre.
  todas() {
    return recursoData<Clase[]>(() => URL);
  }

  // Inscritos de una clase (el entrenador solo puede consultar las suyas). fecha: 'AAAA-MM-DD'.
  inscritos(claseId: Signal<number | null | undefined>, fecha: Signal<string | undefined>) {
    return recursoData<InscritoClase[]>(
      () => (claseId() ? `${URL}/${claseId()}/reservas` : undefined),
      () => ({ fecha: fecha() }),
    );
  }

  // 409 si se traslapa con otra clase del entrenador o de la sala.
  crear(clase: ClaseNueva, opciones?: OpcionesEscritura) {
    return this.http.post<RespuestaAccion<Clase>>(URL, clase, opciones);
  }

  // 409 al cambiar horario o desactivar con reservas futuras, o al bajar el cupo de la ocupación.
  actualizar(id: number, cambios: ClaseCambios, opciones?: OpcionesEscritura) {
    return this.http.put<RespuestaAccion<Clase>>(`${URL}/${id}`, cambios, opciones);
  }

  // 409 si tiene reservas: desactivar con actualizar(id, { activa: false }).
  eliminar(id: number, opciones?: OpcionesEscritura) {
    return this.http.delete<RespuestaAccion>(`${URL}/${id}`, opciones);
  }
}
