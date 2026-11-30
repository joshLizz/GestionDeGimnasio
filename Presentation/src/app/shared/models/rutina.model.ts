import { DiaSemana } from './clase.model';

export type EstadoRutina = 'Activa' | 'Finalizada';

export interface Ejercicio {
  id: number;
  nombre: string;
  grupo_muscular: string;
  descripcion: string | null;
}

export interface EjercicioRutina {
  id: number;
  ejercicio_id: number;
  nombre_ejercicio: string;
  grupo_muscular: string;
  dia_semana: DiaSemana;
  series: number;
  repeticiones: number;
  peso_kg: number | null;
  orden: number;
  notas: string | null;
}

export interface Rutina {
  id: number;
  socio_id: number;
  cedula: string;
  nombre_socio: string;
  entrenador_id: number;
  nombre_entrenador: string;
  nombre: string;
  objetivo: string | null;
  fecha_inicio: string;
  fecha_fin: string | null;
  estado: EstadoRutina;
  total_ejercicios: number;
}

// GET /rutinas/{id} y GET /rutinas/socio/{id}/activa
export interface RutinaDetalle extends Rutina {
  ejercicios: EjercicioRutina[];
}

export interface EjercicioRutinaNuevo {
  ejercicio_id: number;
  dia_semana: DiaSemana;
  series: number;
  repeticiones: number;
  peso_kg?: number | null;
  notas?: string;
}

export interface RutinaNueva {
  socio_id: number;
  entrenador_id: number;
  nombre: string;
  objetivo?: string;
  fecha_inicio: string;
  fecha_fin?: string;
  ejercicios: EjercicioRutinaNuevo[];
}

// Si se envían ejercicios, el backend reemplaza la lista completa.
// objetivo y fecha_fin en null borran el valor guardado; si se omiten, se conserva.
export type RutinaCambios = Partial<Omit<RutinaNueva, 'socio_id' | 'objetivo' | 'fecha_fin'>> & {
  objetivo?: string | null;
  fecha_fin?: string | null;
};

export interface FiltroRutinas {
  socio?: string;
  entrenador_id?: number;
  estado?: EstadoRutina;
}
