import { DiaSemana } from './clase.model';
import { MetodoPago } from './membresia.model';

// Los reportes usan por defecto los últimos 90 días y rechazan rangos de más de 366 días (422).
export interface RangoFechas {
  desde?: string;
  hasta?: string;
}

export interface MembresiaPorVencer {
  membresia_id: number;
  socio_id: number;
  nombre_socio: string;
  telefono: string | null;
  nombre_plan: string;
  fecha_fin: string;
  dias_restantes: number;
}

export interface Dashboard {
  fecha: string;
  socios_activos: number;
  total_socios: number;
  ingresos_mes: number;
  pagos_mes: number;
  asistencias_hoy: number;
  reservas_hoy: number;
  membresias_por_vencer: number;
  detalle_por_vencer: MembresiaPorVencer[];
}

interface Monto {
  total: number;
  pagos: number;
}

export interface ReporteIngresos {
  desde: string;
  hasta: string;
  plan_id: number | null;
  total: number;
  pagos: number;
  por_mes: (Monto & { mes: string })[];
  por_plan: (Monto & { plan_id: number; nombre_plan: string })[];
  por_metodo: (Monto & { metodo: MetodoPago })[];
}

export interface FiltroIngresos extends RangoFechas {
  plan_id?: number;
}

export interface ReporteMembresias {
  fecha_corte: string;
  activas: number;
  vencidas: number;
  canceladas: number;
  programadas: number;
  por_plan: { plan_id: number; nombre_plan: string; activas: number }[];
  por_vencer: MembresiaPorVencer[];
}

export interface ReporteAsistencia {
  desde: string;
  hasta: string;
  total: number;
  socios_distintos: number;
  promedio_diario: number;
  por_dia: { fecha: string; total: number }[];
  por_hora: { hora: number; franja: string; total: number }[];
  por_dia_semana: { dia_semana: DiaSemana; nombre_dia: string; total: number }[];
}

export interface OcupacionClase {
  clase_id: number;
  nombre_disciplina: string;
  nombre_entrenador: string;
  dia_semana: DiaSemana;
  nombre_dia: string;
  hora_inicio: string;
  hora_fin: string;
  sala: string | null;
  activa: boolean;
  cupo_maximo: number;
  sesiones: number;
  capacidad_total: number;
  reservas: number;
  asistieron: number;
  canceladas: number;
  ocupacion: number;
}

export interface ReporteOcupacion {
  desde: string;
  hasta: string;
  reservas: number;
  capacidad_total: number;
  ocupacion_general: number;
  clases: OcupacionClase[];
}

// Para el entrenador, el backend fuerza su propio entrenador_id.
export interface FiltroOcupacion extends RangoFechas {
  disciplina_id?: number;
  entrenador_id?: number;
}
