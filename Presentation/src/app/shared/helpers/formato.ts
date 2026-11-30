import { HttpErrorResponse } from '@angular/common/http';
import { DIAS_SEMANA, DiaSemana } from '../models/clase.model';
import { horaCorta } from './fechas';
import { mensajeDeError } from './interceptors/error.interceptor';

export const colones = (monto: number) => `₡${Math.round(monto).toLocaleString('es-CR')}`;

export const porcentaje = (valor: number) =>
  `${valor.toLocaleString('es-CR', { maximumFractionDigits: 1 })} %`;

export const numero = (valor: number) => valor.toLocaleString('es-CR');

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic'];

// '2026-11' queda como 'nov 2026'
export function mesCorto(mes: string): string {
  const [anio, numeroMes] = mes.split('-').map(Number);
  return `${MESES[numeroMes - 1]} ${anio}`;
}

// Saludo de la pantalla de inicio de cada rol con el nombre del gimnasio: 'Hola, IRON Carlos'.
export const saludo = (nombre?: string | null) =>
  `Hola, IRON ${nombre?.trim().split(' ')[0] ?? ''}`.trim();

export const nombreDia = (dia: DiaSemana) => DIAS_SEMANA.find((d) => d.valor === dia)?.nombre ?? '';

// 'Yoga · Lunes 06:00' para identificar una clase en selects y reportes.
export const describirClase = (c: {
  nombre_disciplina: string;
  dia_semana: DiaSemana;
  hora_inicio: string;
}) => `${c.nombre_disciplina} · ${nombreDia(c.dia_semana)} ${horaCorta(c.hora_inicio)}`;

// Texto para mostrar el error de un recurso (lectura). Los 422 de los reportes traen errors por campo.
export function mensajeDeRecurso(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    const errores = error.error?.errors;
    if (error.status === 422 && errores && typeof errores === 'object') {
      return Object.values(errores as Record<string, string>).join(' ');
    }
    return mensajeDeError(error);
  }
  return 'No se pudieron cargar los datos.';
}
