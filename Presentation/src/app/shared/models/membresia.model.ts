import { RespuestaPaginada } from './api.model';

export type EstadoMembresia = 'Activa' | 'Vencida' | 'Cancelada';
export type MetodoPago = 'Efectivo' | 'Tarjeta' | 'Sinpe';

export const METODOS_PAGO: MetodoPago[] = ['Efectivo', 'Tarjeta', 'Sinpe'];

export interface Plan {
  id: number;
  nombre: string;
  duracion_dias: number;
  precio: number;
  activo: boolean;
}

export type PlanNuevo = Omit<Plan, 'id' | 'activo'> & { activo?: boolean };
export type PlanCambios = Partial<PlanNuevo>;

export interface Membresia {
  id: number;
  socio_id: number;
  cedula: string;
  nombre_socio: string;
  plan_id: number;
  nombre_plan: string;
  precio: number;
  fecha_inicio: string;
  fecha_fin: string;
  estado: EstadoMembresia;
  total_pagado: number;
  dias_restantes: number;
}

// GET /socios/{id}/membresia-actual; data es null si no hay una vigente.
export interface MembresiaActual {
  id: number;
  plan_id: number;
  plan: string;
  fecha_inicio: string;
  fecha_fin: string;
  estado: EstadoMembresia;
  dias_restantes: number;
}

export interface MembresiaNueva {
  socio_id: number;
  plan_id: number;
  metodo: MetodoPago;
}

export interface FiltroMembresias {
  socio?: string;
  estado?: EstadoMembresia;
  plan_id?: number;
  vence_en?: number;
}

export interface Pago {
  id: number;
  membresia_id: number;
  monto: number;
  fecha_pago: string;
  metodo: MetodoPago;
  socio_id: number;
  cedula: string;
  nombre_socio: string;
  nombre_plan: string;
}

export interface RespuestaPagos extends RespuestaPaginada<Pago> {
  monto_total: number;
}

export interface FiltroPagos {
  desde?: string;
  hasta?: string;
  metodo?: MetodoPago;
  socio?: string;
}
