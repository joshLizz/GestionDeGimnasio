import { Injectable, Signal } from '@angular/core';
import { recursoPaginado } from '../helpers/recurso-paginado';
import { FiltroPagos, Pago, RespuestaPagos } from '../models/membresia.model';
import { API, recursoData } from './api';

const URL = `${API}/pagos`;

// Solo lectura: los pagos nacen al crear o renovar una membresía.
@Injectable({ providedIn: 'root' })
export class PagoService {
  // La respuesta trae además monto_total del filtro aplicado (respuesta().monto_total).
  listado(filtros: Signal<FiltroPagos>) {
    return recursoPaginado<Pago, RespuestaPagos>(URL, filtros);
  }

  deMembresia(membresiaId: Signal<number | null | undefined>) {
    return recursoData<Pago[]>(() =>
      membresiaId() ? `${URL}/membresia/${membresiaId()}` : undefined,
    );
  }
}
