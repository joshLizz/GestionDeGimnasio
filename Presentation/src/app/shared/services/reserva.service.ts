import { HttpClient } from '@angular/common/http';
import { Injectable, Signal, inject } from '@angular/core';
import { recursoPaginado } from '../helpers/recurso-paginado';
import { RespuestaAccion } from '../models/api.model';
import { FiltroReservas, Reserva, ReservaNueva, ReservaSocio } from '../models/clase.model';
import { API, OpcionesEscritura, recursoData } from './api';

const URL = `${API}/reservas`;

@Injectable({ providedIn: 'root' })
export class ReservaService {
  private readonly http = inject(HttpClient);

  listado(filtros: Signal<FiltroReservas>) {
    return recursoPaginado<Reserva>(URL, filtros);
  }

  delSocio(socioId: Signal<number | null | undefined>) {
    return recursoData<ReservaSocio[]>(() => (socioId() ? `${URL}/socio/${socioId()}` : undefined));
  }

  // Para el socio, el backend toma el socio_id del token. 409: sin cupo, duplicada o sin membresía vigente.
  crear(reserva: ReservaNueva, opciones?: OpcionesEscritura) {
    return this.http.post<RespuestaAccion<Reserva>>(URL, reserva, opciones);
  }

  // Hasta 1 hora antes del inicio de la clase.
  cancelar(id: number, opciones?: OpcionesEscritura) {
    return this.http.patch<RespuestaAccion<Reserva>>(`${URL}/cancel/${id}`, {}, opciones);
  }
}
