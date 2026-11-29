export interface Entrenador {
  id: number;
  usuario_id: number;
  username: string;
  activo: boolean;
  disciplina_id: number;
  nombre_disciplina: string;
  nombre_completo: string;
  certificacion: string | null;
  telefono: string | null;
}

export interface EntrenadorNuevo {
  nombre_completo: string;
  disciplina_id: number;
  certificacion?: string;
  telefono?: string;
  username: string;
  password: string;
}

// El entrenador, en su propio perfil, solo puede cambiar telefono y certificacion.
export type EntrenadorCambios = Partial<
  Pick<Entrenador, 'nombre_completo' | 'disciplina_id' | 'certificacion' | 'telefono'>
>;

export interface FiltroEntrenadores {
  nombre?: string;
  disciplina?: string;
}
