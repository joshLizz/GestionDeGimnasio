import { HttpClient } from '@angular/common/http';
import { Injectable, Signal, inject } from '@angular/core';
import { recursoPaginado } from '../helpers/recurso-paginado';
import { RespuestaAccion } from '../models/api.model';
import { FiltroMembresias, Membresia, MembresiaNueva, MetodoPago } from '../models/membresia.model';
import { API, OpcionesEscritura, recursoData } from './api';

const URL = `${API}/membresias`;

@Injectable({ providedIn: 'root' })
export class MembresiaService {
  private readonly http = inject(HttpClient);

  listado(filtros: Signal<FiltroMembresias>) {
    return recursoPaginado<Membresia>(URL, filtros);
  }

  delSocio(socioId: Signal<number | null | undefined>) {
    return recursoData<Membresia[]>(() => (socioId() ? `${URL}/socio/${socioId()}` : undefined));
  }

  // Registra el pago en la misma operación. 409 si el socio ya tiene una membresía activa.
  crear(membresia: MembresiaNueva, opciones?: OpcionesEscritura) {
    return this.http.post<RespuestaAccion<Membresia>>(URL, membresia, opciones);
  }

  // Solo en los últimos 7 días de vigencia; si ya venció, el backend crea una nueva desde hoy.
  renovar(id: number, metodo: MetodoPago, opciones?: OpcionesEscritura) {
    return this.http.post<RespuestaAccion<Membresia>>(`${URL}/renovar/${id}`, { metodo }, opciones);
  }

  // Solo membresías activas; corta la vigencia a hoy.
  cancelar(id: number, opciones?: OpcionesEscritura) {
    return this.http.patch<RespuestaAccion<Membresia>>(`${URL}/cancel/${id}`, {}, opciones);
  }
}
