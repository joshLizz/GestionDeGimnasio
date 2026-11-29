export type DiaSemana = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export const DIAS_SEMANA: { valor: DiaSemana; nombre: string }[] = [
  { valor: 1, nombre: 'Lunes' },
  { valor: 2, nombre: 'Martes' },
  { valor: 3, nombre: 'Miércoles' },
  { valor: 4, nombre: 'Jueves' },
  { valor: 5, nombre: 'Viernes' },
  { valor: 6, nombre: 'Sábado' },
  { valor: 7, nombre: 'Domingo' },
];

export interface Disciplina {
  id: number;
  nombre: string;
}

// hora_inicio y hora_fin llegan como 'HH:MM:SS'; al enviar basta 'HH:MM'.
export interface Clase {
  id: number;
  disciplina_id: number;
  nombre_disciplina: string;
  entrenador_id: number;
  nombre_entrenador: string;
  dia_semana: DiaSemana;
  hora_inicio: string;
  hora_fin: string;
  cupo_maximo: number;
  sala: string | null;
  activa: boolean;
}

export interface ClaseNueva {
  disciplina_id: number;
  entrenador_id: number;
  dia_semana: DiaSemana;
  hora_inicio: string;
  hora_fin: string;
  cupo_maximo: number;
  sala?: string;
  activa?: boolean;
}

export type ClaseCambios = Partial<ClaseNueva>;

export interface FiltroClases {
  disciplina?: string;
  entrenador?: string;
  dia_semana?: DiaSemana;
  activa?: 0 | 1;
}

export type EstadoReserva = 'Reservada' | 'Asistió' | 'Cancelada';

export interface Reserva {
  id: number;
  socio_id: number;
  cedula: string;
  nombre_socio: string;
  clase_id: number;
  nombre_disciplina: string;
  nombre_entrenador: string;
  hora_inicio: string;
  hora_fin: string;
  sala: string | null;
  fecha_clase: string;
  estado: EstadoReserva;
}

// Para el socio, el backend ignora socio_id y usa el del token.
// GET /reservas/socio/{id}: historial del socio, de la fecha más reciente a la más antigua.
export interface ReservaSocio {
  id: number;
  fecha_clase: string;
  estado: EstadoReserva;
  clase_id: number;
  disciplina: string;
  hora_inicio: string;
  hora_fin: string;
  sala: string | null;
  entrenador: string;
}

export interface ReservaNueva {
  socio_id?: number;
  clase_id: number;
  fecha_clase: string;
}

export interface FiltroReservas {
  fecha?: string;
  clase_id?: number;
  socio?: string;
  estado?: EstadoReserva;
}

// GET /clases/{id}/reservas
export interface InscritoClase {
  id: number;
  fecha_clase: string;
  estado: EstadoReserva;
  socio_id: number;
  cedula: string;
  socio: string;
}

export interface Asistencia {
  id: number;
  socio_id: number;
  cedula: string;
  nombre_socio: string;
  fecha_hora_entrada: string;
}

export interface FiltroAsistencias {
  fecha?: string;
  desde?: string;
  hasta?: string;
  socio?: string;
}
