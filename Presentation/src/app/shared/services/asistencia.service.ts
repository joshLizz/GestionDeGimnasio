import { HttpClient } from '@angular/common/http';
import { Injectable, Signal, inject } from '@angular/core';
import { recursoPaginado } from '../helpers/recurso-paginado';
import { RespuestaAccion } from '../models/api.model';
import { Asistencia, FiltroAsistencias } from '../models/clase.model';
import { API, OpcionesEscritura, recursoData } from './api';

const URL = `${API}/asistencias`;

@Injectable({ providedIn: 'root' })
export class AsistenciaService {
  private readonly http = inject(HttpClient);

  listado(filtros: Signal<FiltroAsistencias>) {
    return recursoPaginado<Asistencia>(URL, filtros);
  }

  delSocio(socioId: Signal<number | null | undefined>) {
    return recursoData<Asistencia[]>(() => (socioId() ? `${URL}/socio/${socioId()}` : undefined));
  }

  // Recepción envía la cédula; en la app del socio va vacío y el backend usa el socio del token.
  // 409 si ya entró hoy o la membresía no está vigente; 404 si la cédula no existe.
  checkin(cedula?: string, opciones?: OpcionesEscritura) {
    return this.http.post<RespuestaAccion<Asistencia>>(
      `${URL}/checkin`,
      cedula ? { cedula } : {},
      opciones,
    );
  }
}
