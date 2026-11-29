import { HttpClient } from '@angular/common/http';
import { Injectable, Signal, inject, signal } from '@angular/core';
import { RespuestaAccion } from '../models/api.model';
import { Plan, PlanCambios, PlanNuevo } from '../models/membresia.model';
import { API, OpcionesEscritura, recursoData } from './api';

const URL = `${API}/planes`;

@Injectable({ providedIn: 'root' })
export class PlanService {
  private readonly http = inject(HttpClient);

  // Para quien no es admin, el backend devuelve solo los planes activos.
  lista(soloActivos: Signal<boolean> = signal(false)) {
    return recursoData<Plan[]>(
      () => URL,
      () => (soloActivos() ? { activos: 1 } : {}),
    );
  }

  crear(plan: PlanNuevo, opciones?: OpcionesEscritura) {
    return this.http.post<RespuestaAccion<Plan>>(URL, plan, opciones);
  }

  actualizar(id: number, cambios: PlanCambios, opciones?: OpcionesEscritura) {
    return this.http.put<RespuestaAccion<Plan>>(`${URL}/${id}`, cambios, opciones);
  }

  // 409 si tiene membresías: en ese caso se desactiva con actualizar(id, { activo: false }).
  eliminar(id: number, opciones?: OpcionesEscritura) {
    return this.http.delete<RespuestaAccion>(`${URL}/${id}`, opciones);
  }
}
